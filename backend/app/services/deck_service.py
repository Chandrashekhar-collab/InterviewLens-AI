"""Service layer for secure PPTX/PDF deck upload, bounded rendering, ownership, and cleanup."""

import asyncio
from pathlib import Path
import shutil
from typing import List, Optional
import uuid
from fastapi import UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import settings
from app.core.exceptions import BadRequestException, NotFoundException
from app.core.logging import logger
from app.engines.deck_processing import DeckProcessor, DeckUploadValidator
from app.models.deck import PresentationDeck, PresentationSlide
from app.schemas.deck import DeckDetailResponse, DeckSlideResponse


class DeckService:
    """Manages PPTX/PDF deck uploads, bounded rendering, asset streaming, and deletion."""

    UPLOAD_CHUNK_SIZE: int = 64 * 1024  # 64 KB
    _render_semaphore: asyncio.Semaphore = asyncio.Semaphore(1)

    @classmethod
    def _cleanup_dir(cls, dir_path: Optional[Path]) -> None:
        if dir_path is None:
            return
        try:
            if dir_path.exists():
                shutil.rmtree(dir_path, ignore_errors=False)
        except Exception as exc:
            logger.error(f"Failed to clean up deck directory '{dir_path}': {exc}", exc_info=True)

    @classmethod
    def build_slide_response(cls, slide: PresentationSlide) -> DeckSlideResponse:
        """Convert PresentationSlide ORM model to public DTO without exposing filesystem paths."""
        has_image = bool(slide.image_filename)
        has_thumb = bool(slide.thumbnail_filename)
        base = f"{settings.API_V1_STR}/decks/{slide.deck_id}/slides/{slide.slide_index}"
        return DeckSlideResponse(
            id=slide.id,
            deck_id=slide.deck_id,
            slide_index=slide.slide_index,
            title=slide.title,
            extracted_text=slide.extracted_text,
            speaker_notes=slide.speaker_notes,
            width=slide.width,
            height=slide.height,
            has_image=has_image,
            has_thumbnail=has_thumb,
            image_url=f"{base}/image" if has_image else None,
            thumbnail_url=f"{base}/thumbnail" if has_thumb else None,
            structured_content=slide.structured_content,
            processing_status=slide.processing_status,
        )

    @classmethod
    async def recover_interrupted_decks(cls, db: AsyncSession) -> int:
        """Mark any decks left in pending/processing after a server restart as failed."""
        res = await db.execute(
            select(PresentationDeck).where(
                PresentationDeck.processing_status.in_(["pending", "processing"])
            )
        )
        stuck = list(res.scalars().all())
        for deck in stuck:
            deck.processing_status = "failed"
            deck.error_message = "Deck processing was interrupted by server restart."
        if stuck:
            await db.commit()
            logger.warning(f"Recovered {len(stuck)} interrupted presentation deck(s) on startup.")
        return len(stuck)

    @classmethod
    async def upload_and_process_deck(
        cls,
        db: AsyncSession,
        user_id: uuid.UUID,
        file: UploadFile,
        title: Optional[str] = None,
    ) -> PresentationDeck:
        """Validate, securely store, and process an uploaded PPTX or PDF presentation deck."""
        original_filename = Path(file.filename or "presentation.pdf").name
        max_bytes = settings.MAX_DECK_UPLOAD_SIZE_BYTES
        max_mb = max_bytes / (1024 * 1024)
        deck_id = uuid.uuid4()
        deck_dir: Optional[Path] = None

        try:
            ext, file_format = DeckUploadValidator.validate_extension(original_filename)

            header_buffer = bytearray()
            total_bytes = 0
            while len(header_buffer) < 8:
                remaining = max_bytes - total_bytes
                to_read = min(cls.UPLOAD_CHUNK_SIZE, max(remaining + 1, 1))
                chunk = await file.read(to_read)
                if not chunk:
                    break
                total_bytes += len(chunk)
                if total_bytes > max_bytes:
                    raise BadRequestException(
                        f"Presentation file size exceeds maximum limit of {max_mb:.0f} MB"
                    )
                header_buffer.extend(chunk)

            DeckUploadValidator.validate_magic_bytes(ext, bytes(header_buffer[:8]))

            base_decks_dir = Path(settings.DECKS_DIR).resolve()
            base_decks_dir.mkdir(parents=True, exist_ok=True)
            deck_dir = (base_decks_dir / str(deck_id)).resolve()
            deck_dir.mkdir(parents=True, exist_ok=True)

            stored_filename = f"{deck_id}{ext}"
            source_path = deck_dir / stored_filename

            with open(source_path, "wb") as f:
                f.write(header_buffer)
                while True:
                    remaining = max_bytes - total_bytes
                    to_read = min(cls.UPLOAD_CHUNK_SIZE, max(remaining + 1, 1))
                    chunk = await file.read(to_read)
                    if not chunk:
                        break
                    total_bytes += len(chunk)
                    if total_bytes > max_bytes:
                        raise BadRequestException(
                            f"Presentation file size exceeds maximum limit of {max_mb:.0f} MB"
                        )
                    f.write(chunk)

            # Structural & security validation before persisting/processing
            if file_format == "pptx":
                DeckUploadValidator.validate_pptx_zip_safety(source_path)
            else:
                DeckUploadValidator.validate_pdf_safety(source_path)

            derived_title = (title or "").strip() or Path(original_filename).stem or original_filename
            deck = PresentationDeck(
                id=deck_id,
                user_id=user_id,
                title=derived_title[:200],
                original_filename=original_filename[:255],
                file_format=file_format,
                file_size_bytes=total_bytes,
                stored_filename=stored_filename,
                storage_dir=str(deck_dir),
                processing_status="pending",
                rendering_mode=None,
                slide_count=0,
            )
            db.add(deck)
            await db.commit()
            await db.refresh(deck)
        except Exception:
            try:
                await db.rollback()
            except Exception:
                pass
            cls._cleanup_dir(deck_dir)
            raise
        finally:
            try:
                await file.close()
            except Exception:
                pass

        # Transition to processing and run bounded rendering
        deck.processing_status = "processing"
        await db.commit()

        try:
            async with cls._render_semaphore:
                if file_format == "pdf":
                    result = await asyncio.to_thread(DeckProcessor.process_pdf, source_path, deck_dir)
                else:
                    result = await asyncio.to_thread(DeckProcessor.process_pptx, source_path, deck_dir)

            for s_data in result["slides"]:
                slide = PresentationSlide(
                    deck_id=deck.id,
                    slide_index=s_data["slide_index"],
                    title=s_data["title"],
                    extracted_text=s_data["extracted_text"],
                    speaker_notes=s_data["speaker_notes"],
                    width=s_data["width"],
                    height=s_data["height"],
                    image_filename=s_data["image_filename"],
                    thumbnail_filename=s_data["thumbnail_filename"],
                    structured_content=s_data["structured_content"],
                    processing_status=s_data["processing_status"],
                )
                db.add(slide)

            deck.rendering_mode = result["rendering_mode"]
            deck.slide_count = result["slide_count"]
            deck.processing_status = "ready"
            deck.error_message = None
            await db.commit()
            await db.refresh(deck)
            return deck
        except BadRequestException:
            await db.rollback()
            try:
                await db.delete(deck)
                await db.commit()
            except Exception:
                await db.rollback()
            cls._cleanup_dir(deck_dir)
            raise
        except Exception as exc:
            logger.error(f"Deck processing failed for {deck.id}: {exc}", exc_info=True)
            await db.rollback()
            deck.processing_status = "failed"
            deck.error_message = "Failed to process presentation document."
            await db.commit()
            await db.refresh(deck)
            return deck

    @classmethod
    async def list_user_decks(
        cls,
        db: AsyncSession,
        user_id: uuid.UUID,
        skip: int = 0,
        limit: int = 20,
    ) -> List[PresentationDeck]:
        """List presentation decks belonging to the authenticated user."""
        res = await db.execute(
            select(PresentationDeck)
            .where(PresentationDeck.user_id == user_id)
            .order_by(PresentationDeck.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        return list(res.scalars().all())

    @classmethod
    async def get_owned_deck(
        cls,
        db: AsyncSession,
        deck_id: uuid.UUID,
        user_id: uuid.UUID,
    ) -> PresentationDeck:
        """Fetch an owned deck with its ordered slides; return 404 for missing or non-owned decks."""
        res = await db.execute(
            select(PresentationDeck)
            .where(
                PresentationDeck.id == deck_id,
                PresentationDeck.user_id == user_id,
            )
            .options(selectinload(PresentationDeck.slides))
        )
        deck = res.scalar_one_or_none()
        if not deck:
            raise NotFoundException("Presentation deck not found")
        return deck

    @classmethod
    async def get_deck_detail(
        cls,
        db: AsyncSession,
        deck_id: uuid.UUID,
        user_id: uuid.UUID,
    ) -> DeckDetailResponse:
        """Return deck metadata and ordered slide summaries."""
        deck = await cls.get_owned_deck(db=db, deck_id=deck_id, user_id=user_id)
        return DeckDetailResponse(
            id=deck.id,
            user_id=deck.user_id,
            title=deck.title,
            original_filename=deck.original_filename,
            file_format=deck.file_format,
            file_size_bytes=deck.file_size_bytes,
            processing_status=deck.processing_status,
            rendering_mode=deck.rendering_mode,
            slide_count=deck.slide_count,
            error_message=deck.error_message,
            created_at=deck.created_at,
            updated_at=deck.updated_at,
            slides=[cls.build_slide_response(s) for s in sorted(deck.slides, key=lambda x: x.slide_index)],
        )

    @classmethod
    async def get_slide_asset_path(
        cls,
        db: AsyncSession,
        deck_id: uuid.UUID,
        slide_index: int,
        user_id: uuid.UUID,
        kind: str,
    ) -> Path:
        """Resolve a verified slide image or thumbnail path inside the deck's storage directory."""
        deck = await cls.get_owned_deck(db=db, deck_id=deck_id, user_id=user_id)
        slide = next((s for s in deck.slides if s.slide_index == slide_index), None)
        if not slide:
            raise NotFoundException("Presentation slide not found")

        filename = slide.image_filename if kind == "image" else slide.thumbnail_filename
        if not filename:
            raise NotFoundException(f"Slide {kind} is not available for this rendering mode")

        deck_root = Path(deck.storage_dir).resolve()
        asset_path = (deck_root / filename).resolve()
        if asset_path.parent != deck_root or not asset_path.exists():
            raise NotFoundException(f"Slide {kind} file not found")

        return asset_path

    @classmethod
    async def delete_deck(
        cls,
        db: AsyncSession,
        deck_id: uuid.UUID,
        user_id: uuid.UUID,
    ) -> None:
        """Delete an owned deck from the database and clean up its stored directory."""
        deck = await cls.get_owned_deck(db=db, deck_id=deck_id, user_id=user_id)
        storage_dir = Path(deck.storage_dir)
        await db.delete(deck)
        await db.commit()
        cls._cleanup_dir(storage_dir)
