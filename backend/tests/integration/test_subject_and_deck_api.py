"""Integration tests for subject-based interviews (python/dsa/dbms) and PPTX/PDF deck APIs."""

import io
from pathlib import Path
from unittest.mock import patch
import uuid
import pytest
from httpx import AsyncClient

from tests.unit.test_subject_and_deck_processing import (
    create_synthetic_pdf_bytes,
    create_synthetic_pptx_bytes,
)


async def get_auth_headers(client: AsyncClient, email: str, name: str) -> dict:
    await client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password12345!", "full_name": name},
    )
    login_res = await client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "Password12345!"},
    )
    return {"Authorization": f"Bearer {login_res.json()['access_token']}"}


# -----------------------------------------------------------------------------
# Subject-Based Interviews Integration Tests
# -----------------------------------------------------------------------------

@pytest.mark.asyncio
@pytest.mark.parametrize("subject", ["python", "dsa", "dbms"])
async def test_subject_interview_creation_selection_evaluation_and_report(
    client: AsyncClient, subject: str
):
    """Verify python/dsa/dbms interview lifecycle, beginner/intermediate/advanced difficulty, and report."""
    headers = await get_auth_headers(client, f"{subject}_cand@example.com", f"{subject} User")

    create_res = await client.post(
        "/api/v1/interviews",
        json={
            "title": f"{subject.upper()} Prep",
            "target_role": "software_engineer",
            "subject": subject,
            "interview_type": "technical",
            "difficulty_level": "beginner",
            "experience_level": "entry",
            "total_questions": 2,
        },
        headers=headers,
    )
    assert create_res.status_code == 201
    interview = create_res.json()
    assert interview["subject"] == subject
    assert interview["difficulty_level"] == "beginner"
    interview_id = interview["id"]

    start_res = await client.post(f"/api/v1/interviews/{interview_id}/start", headers=headers)
    assert start_res.status_code == 200
    q1 = start_res.json()
    assert q1["question"]["subject"] == subject
    iq_1_id = q1["interview_question_id"]

    eval_res = await client.post(
        "/api/v1/evaluations/text",
        json={
            "interview_id": interview_id,
            "interview_question_id": iq_1_id,
            "answer_text": "Detailed technical explanation with concrete examples and trade-offs.",
        },
        headers=headers,
    )
    assert eval_res.status_code == 201

    next_res = await client.post(f"/api/v1/interviews/{interview_id}/questions/next", json={}, headers=headers)
    assert next_res.status_code == 200
    assert next_res.json()["question"]["subject"] == subject
    assert next_res.json()["question"]["id"] != q1["question"]["id"]

    await client.post(f"/api/v1/interviews/{interview_id}/complete", headers=headers)
    rep_res = await client.get(f"/api/v1/interviews/{interview_id}/report", headers=headers)
    assert rep_res.status_code == 200
    assert rep_res.json()["interview"]["subject"] == subject


@pytest.mark.asyncio
async def test_invalid_subject_and_difficulty_rejected(client: AsyncClient):
    """Verify invalid subject or difficulty returns 422."""
    headers = await get_auth_headers(client, "bad_subj@example.com", "Bad Subj")
    res_subj = await client.post(
        "/api/v1/interviews",
        json={"title": "Invalid Subject", "subject": "rust", "difficulty_level": "beginner"},
        headers=headers,
    )
    assert res_subj.status_code == 422

    res_diff = await client.post(
        "/api/v1/interviews",
        json={"title": "Invalid Diff", "subject": "python", "difficulty_level": "expert"},
        headers=headers,
    )
    assert res_diff.status_code == 422


# -----------------------------------------------------------------------------
# PPTX / PDF Deck Integration Tests
# -----------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_deck_upload_pdf_and_pptx_viewing_ownership_and_deletion(client: AsyncClient, tmp_path):
    """Verify PDF & PPTX upload, image/thumbnail streaming, 404 ownership, presentation link, and delete."""
    headers_a = await get_auth_headers(client, "deck_owner@example.com", "Deck Owner")
    headers_b = await get_auth_headers(client, "deck_other@example.com", "Deck Other")

    with patch("app.services.deck_service.settings.DECKS_DIR", str(tmp_path)):
        # 1. Valid PDF upload -> rendered_images
        pdf_bytes = create_synthetic_pdf_bytes(num_pages=2, blank=False)
        pdf_res = await client.post(
            "/api/v1/decks/upload",
            data={"title": "Architecture PDF"},
            files={"file": ("arch.pdf", io.BytesIO(pdf_bytes), "application/pdf")},
            headers=headers_a,
        )
        assert pdf_res.status_code == 201
        pdf_deck = pdf_res.json()
        assert pdf_deck["processing_status"] == "ready"
        assert pdf_deck["rendering_mode"] == "rendered_images"
        assert pdf_deck["slide_count"] == 2
        pdf_id = pdf_deck["id"]

        # Detail & image/thumbnail streaming
        detail = (await client.get(f"/api/v1/decks/{pdf_id}", headers=headers_a)).json()
        assert len(detail["slides"]) == 2
        assert detail["slides"][0]["slide_index"] == 0
        assert detail["slides"][0]["has_image"] is True

        img_res = await client.get(f"/api/v1/decks/{pdf_id}/slides/0/image", headers=headers_a)
        assert img_res.status_code == 200
        assert img_res.headers["content-type"] == "image/png"

        thumb_res = await client.get(f"/api/v1/decks/{pdf_id}/slides/0/thumbnail", headers=headers_a)
        assert thumb_res.status_code == 200
        assert thumb_res.headers["content-type"] == "image/png"

        # 2. Valid PPTX upload -> structured_cards (when LibreOffice unavailable)
        pptx_bytes = create_synthetic_pptx_bytes(num_slides=2)
        with patch("app.engines.deck_processing.processor.DeckProcessor.detect_libreoffice", return_value=None):
            pptx_res = await client.post(
                "/api/v1/decks/upload",
                files={"file": ("ai.pptx", io.BytesIO(pptx_bytes), "application/vnd.openxmlformats-officedocument.presentationml.presentation")},
                headers=headers_a,
            )
        assert pptx_res.status_code == 201
        pptx_deck = pptx_res.json()
        assert pptx_deck["title"] == "ai"
        assert pptx_deck["processing_status"] == "ready"
        assert pptx_deck["rendering_mode"] == "structured_cards"
        pptx_id = pptx_deck["id"]

        # 3. Create presentation linked to deck_id
        pres_res = await client.post(
            "/api/v1/presentations",
            json={"title": "Deck Demo", "topic": "System Design", "deck_id": pptx_id},
            headers=headers_a,
        )
        assert pres_res.status_code == 201
        assert pres_res.json()["deck_id"] == pptx_id
        assert pres_res.json()["slide_outline"] == ["Slide Title 1", "Slide Title 2"]

        # 4. Cross-user ownership -> 404 (and unauthenticated -> 401)
        assert (await client.get(f"/api/v1/decks/{pdf_id}")).status_code == 401
        assert (await client.get(f"/api/v1/decks/{pdf_id}", headers=headers_b)).status_code == 404
        assert (await client.get(f"/api/v1/decks/{pdf_id}/slides/0/image", headers=headers_b)).status_code == 404
        assert (await client.delete(f"/api/v1/decks/{pdf_id}", headers=headers_b)).status_code == 404

        # 5. Delete deck cleans up storage
        deck_folder = tmp_path / pdf_id
        assert deck_folder.exists()
        del_res = await client.delete(f"/api/v1/decks/{pdf_id}", headers=headers_a)
        assert del_res.status_code == 200
        assert not deck_folder.exists()


@pytest.mark.asyncio
async def test_deck_upload_rejections_and_limits(client: AsyncClient, tmp_path):
    """Verify unsupported, malformed, oversized, and >40-slide uploads are rejected."""
    headers = await get_auth_headers(client, "deck_guard@example.com", "Deck Guard")

    with patch("app.services.deck_service.settings.DECKS_DIR", str(tmp_path)):
        # Unsupported extension
        bad_ext = await client.post(
            "/api/v1/decks/upload",
            files={"file": ("notes.txt", io.BytesIO(b"hello world"), "text/plain")},
            headers=headers,
        )
        assert bad_ext.status_code == 400

        # Malformed PDF signature
        bad_sig = await client.post(
            "/api/v1/decks/upload",
            files={"file": ("fake.pdf", io.BytesIO(b"NOT_A_PDF_HEADER"), "application/pdf")},
            headers=headers,
        )
        assert bad_sig.status_code == 400

        # Oversized upload
        with patch("app.services.deck_service.settings.MAX_DECK_UPLOAD_SIZE_BYTES", 50):
            over = await client.post(
                "/api/v1/decks/upload",
                files={"file": ("big.pdf", io.BytesIO(create_synthetic_pdf_bytes(1)), "application/pdf")},
                headers=headers,
            )
            assert over.status_code == 400

        # Excessive slide count (> 40)
        over_slides = await client.post(
            "/api/v1/decks/upload",
            files={"file": ("41pages.pdf", io.BytesIO(create_synthetic_pdf_bytes(41, blank=True)), "application/pdf")},
            headers=headers,
        )
        assert over_slides.status_code == 400


@pytest.mark.asyncio
async def test_report_chart_data_and_candidate_progress_card(client: AsyncClient):
    """Verify Bar/Pie chart_data in interview report and GET /api/v1/reports/progress-card."""
    # Unauthenticated -> 401
    assert (await client.get("/api/v1/reports/progress-card")).status_code == 401

    headers = await get_auth_headers(client, "progress_chart@example.com", "Chart User")

    # Complete a Python interview
    create_res = await client.post(
        "/api/v1/interviews",
        json={
            "title": "Python Progress Test",
            "target_role": "software_engineer",
            "subject": "python",
            "interview_type": "technical",
            "difficulty_level": "beginner",
            "total_questions": 2,
        },
        headers=headers,
    )
    interview_id = create_res.json()["id"]
    q1 = (await client.post(f"/api/v1/interviews/{interview_id}/start", headers=headers)).json()
    await client.post(
        "/api/v1/evaluations/text",
        json={
            "interview_id": interview_id,
            "interview_question_id": q1["interview_question_id"],
            "answer_text": "Lists are mutable O(N) scan while sets and dicts are hashable O(1) lookup.",
        },
        headers=headers,
    )
    q2 = (await client.post(f"/api/v1/interviews/{interview_id}/questions/next", json={}, headers=headers)).json()
    await client.post(
        "/api/v1/evaluations/text",
        json={
            "interview_id": interview_id,
            "interview_question_id": q2["interview_question_id"],
            "answer_text": "Strings are immutable so join avoids O(N^2) concatenation.",
        },
        headers=headers,
    )
    await client.post(f"/api/v1/interviews/{interview_id}/complete", headers=headers)

    # Check chart_data on single interview report
    rep = (await client.get(f"/api/v1/interviews/{interview_id}/report", headers=headers)).json()
    charts = rep["chart_data"]
    assert charts is not None
    assert len(charts["question_scores_bar"]) == 2
    assert len(charts["evaluation_dimensions_bar"]) == 5
    assert sum(s["percentage"] for s in charts["category_distribution_pie"]) == pytest.approx(100.0, abs=0.1)
    assert sum(s["percentage"] for s in charts["score_band_pie"]) == pytest.approx(100.0, abs=0.1)

    # Check candidate progress card endpoint
    card_res = await client.get("/api/v1/reports/progress-card", headers=headers)
    assert card_res.status_code == 200
    card = card_res.json()
    assert card["total_interviews"] == 1
    assert card["completed_interviews"] == 1
    assert "python" in card["subject_averages"]
    assert len(card["interview_score_trend_bar"]) == 1
    assert len(card["subject_performance_bar"]) == 1
    assert sum(s["percentage"] for s in card["subject_distribution_pie"]) == pytest.approx(100.0, abs=0.1)
    assert sum(s["percentage"] for s in card["performance_tier_pie"]) == pytest.approx(100.0, abs=0.1)
    assert len(card["recent_sessions"]) == 1
