"""Regression tests for critical and high-priority backend security and reliability fixes."""

from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch
import uuid

import pytest

from app.config import settings
from app.core.exceptions import BadRequestException, UnauthorizedException
from app.core.rate_limit import InMemoryRateLimiter, RateLimitExceededException
from app.main import lifespan
from app.services.auth_service import AuthService
from app.services.deck_service import DeckService


def test_rate_limiter_enforces_limit_and_prunes_stale_keys() -> None:
    limiter = InMemoryRateLimiter()
    for i in range(1005):
        limiter._hits[f"stale:{i}"].append(0.0)

    limiter.check("active:127.0.0.1", max_requests=2, window_seconds=60)
    limiter.check("active:127.0.0.1", max_requests=2, window_seconds=60)

    # Stale keys should have been pruned once > 1000 buckets accumulated
    assert "stale:0" not in limiter._hits

    with pytest.raises(RateLimitExceededException):
        limiter.check("active:127.0.0.1", max_requests=2, window_seconds=60)


@pytest.mark.asyncio
async def test_lifespan_rejects_default_secret_key_in_production(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "APP_ENV", "production")
    monkeypatch.setattr(
        settings,
        "SECRET_KEY",
        "insecure-dev-secret-key-must-be-replaced-with-secure-random-bytes-min64chars",
    )
    with pytest.raises(RuntimeError, match="SECRET_KEY"):
        async with lifespan(MagicMock()):
            pass


@pytest.mark.asyncio
async def test_rotate_refresh_token_rejects_concurrent_replay() -> None:
    token_record = SimpleNamespace(
        id=uuid.uuid4(),
        user_id=uuid.uuid4(),
        expires_at=__import__("datetime").datetime.now(__import__("datetime").timezone.utc)
        + __import__("datetime").timedelta(days=1),
        is_revoked=False,
    )
    select_result = MagicMock()
    select_result.scalar_one_or_none.return_value = token_record

    update_result = MagicMock()
    update_result.rowcount = 0  # Simulates concurrent request already consuming token

    db = AsyncMock()
    db.execute = AsyncMock(side_effect=[select_result, update_result])

    with pytest.raises(UnauthorizedException, match="Invalid or revoked refresh token"):
        await AuthService.rotate_refresh_token(db=db, raw_refresh_token="a" * 32)

    db.rollback.assert_awaited_once()


@pytest.mark.asyncio
async def test_deck_upload_cleans_up_on_processing_bad_request(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "DECKS_DIR", str(tmp_path))

    upload_file = MagicMock()
    upload_file.filename = "too_many_slides.pdf"
    upload_file.read = AsyncMock(side_effect=[b"%PDF-1.4\n1 0 obj\n", b""])
    upload_file.close = AsyncMock()

    db = AsyncMock()
    db.add = MagicMock()

    with (
        patch("app.services.deck_service.DeckUploadValidator.validate_pdf_safety", return_value=5),
        patch(
            "app.services.deck_service.DeckProcessor.process_pdf",
            side_effect=BadRequestException("Slide count exceeds limit"),
        ),
    ):
        with pytest.raises(BadRequestException, match="Slide count exceeds limit"):
            await DeckService.upload_and_process_deck(
                db=db,
                user_id=uuid.uuid4(),
                file=upload_file,
                title="Test Deck",
            )

    db.delete.assert_awaited_once()
    assert list(tmp_path.iterdir()) == []
