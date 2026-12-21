"""Service layer for presentation assessment lifecycle, slide progression, and reporting."""

from datetime import datetime, timezone
from typing import List, Optional
import uuid
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import BadRequestException, ForbiddenException, NotFoundException
from app.models.deck import PresentationDeck
from app.models.presentation import PresentationSession
from app.models.recording import AudioRecording
from app.models.telemetry import GestureObservationRecord, HeadOrientationRecord
from app.schemas.audio import SpeechReportResponse
from app.schemas.presentation import (
    PresentationCompleteRequest,
    PresentationCreateRequest,
    PresentationReportResponse,
    PresentationResponse,
    PresentationSlidesResponse,
    SlideItem,
)
from app.schemas.telemetry import (
    GestureObservationSummaryResponse,
    HeadOrientationSummaryResponse,
)
from app.services.audio_service import AudioService


class PresentationService:
    """Manages presentation sessions, slide coverage, and consolidated presentation reports."""

    @staticmethod
    def _to_utc_now() -> datetime:
        return datetime.now(timezone.utc)

    @classmethod
    async def create_presentation(
        cls,
        db: AsyncSession,
        user_id: uuid.UUID,
        data: PresentationCreateRequest,
    ) -> PresentationSession:
        """Create a new presentation assessment session in 'draft' status."""
        clean_outline = [s.strip() for s in (data.slide_outline or []) if s and s.strip()]
        linked_deck_id: Optional[uuid.UUID] = None

        if data.deck_id is not None:
            deck_res = await db.execute(
                select(PresentationDeck)
                .where(
                    PresentationDeck.id == data.deck_id,
                    PresentationDeck.user_id == user_id,
                )
                .options(selectinload(PresentationDeck.slides))
            )
            deck = deck_res.scalar_one_or_none()
            if not deck:
                raise NotFoundException("Presentation deck not found")
            if deck.processing_status != "ready":
                raise BadRequestException(
                    f"Presentation deck is not ready (current status: '{deck.processing_status}')"
                )
            linked_deck_id = deck.id
            if not clean_outline:
                clean_outline = [
                    (s.title or f"Slide {s.slide_index + 1}")
                    for s in sorted(deck.slides, key=lambda x: x.slide_index)
                ]

        if not clean_outline:
            raise BadRequestException("slide_outline must contain at least one non-empty slide title")

        session = PresentationSession(
            user_id=user_id,
            title=data.title.strip(),
            topic=data.topic.strip(),
            target_audience=data.target_audience.strip(),
            target_duration_seconds=data.target_duration_seconds,
            slide_outline=clean_outline,
            covered_slides=[],
            current_slide_index=0,
            status="draft",
            deck_id=linked_deck_id,
        )
        db.add(session)
        await db.commit()
        await db.refresh(session)
        return session

    @classmethod
    async def list_user_presentations(
        cls,
        db: AsyncSession,
        user_id: uuid.UUID,
        skip: int = 0,
        limit: int = 50,
    ) -> List[PresentationSession]:
        """List presentation sessions owned by the current user."""
        res = await db.execute(
            select(PresentationSession)
            .where(PresentationSession.user_id == user_id)
            .order_by(PresentationSession.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        return list(res.scalars().all())

    @classmethod
    async def get_presentation_by_id(
        cls,
        db: AsyncSession,
        presentation_id: uuid.UUID,
        user_id: uuid.UUID,
    ) -> PresentationSession:
        """Fetch a presentation session with strict ownership validation."""
        res = await db.execute(
            select(PresentationSession).where(PresentationSession.id == presentation_id)
        )
        presentation = res.scalar_one_or_none()
        if not presentation:
            raise NotFoundException("Presentation session not found")
        if presentation.user_id != user_id:
            raise ForbiddenException("You do not have access to this presentation session")
        return presentation

    @classmethod
    async def start_presentation(
        cls,
        db: AsyncSession,
        presentation_id: uuid.UUID,
        user_id: uuid.UUID,
    ) -> PresentationSession:
        """Transition a presentation session from 'draft' to 'in_progress'."""
        presentation = await cls.get_presentation_by_id(db, presentation_id, user_id)
        if presentation.status != "draft":
            raise BadRequestException(
                f"Cannot start presentation in '{presentation.status}' status (must be 'draft')"
            )

        presentation.status = "in_progress"
        presentation.started_at = cls._to_utc_now()
        presentation.current_slide_index = 0
        presentation.covered_slides = [0]
        await db.commit()
        await db.refresh(presentation)
        return presentation

    @classmethod
    async def record_slide_progress(
        cls,
        db: AsyncSession,
        presentation_id: uuid.UUID,
        user_id: uuid.UUID,
        slide_index: int,
    ) -> PresentationSession:
        """Record navigation to a slide index within slide_outline."""
        presentation = await cls.get_presentation_by_id(db, presentation_id, user_id)
        if presentation.status != "in_progress":
            raise BadRequestException(
                f"Presentation is not in progress (current status: '{presentation.status}')"
            )
        if slide_index >= len(presentation.slide_outline):
            raise BadRequestException(
                f"slide_index {slide_index} out of range for {len(presentation.slide_outline)} slides"
            )

        covered = list(presentation.covered_slides or [])
        if slide_index not in covered:
            covered.append(slide_index)
        presentation.covered_slides = covered
        presentation.current_slide_index = slide_index
        await db.commit()
        await db.refresh(presentation)
        return presentation

    @classmethod
    async def get_presentation_slides(
        cls,
        db: AsyncSession,
        presentation_id: uuid.UUID,
        user_id: uuid.UUID,
    ) -> PresentationSlidesResponse:
        """Retrieve slide outline with coverage and active-slide indicators."""
        presentation = await cls.get_presentation_by_id(db, presentation_id, user_id)
        outline = list(presentation.slide_outline or [])
        covered_set = set(presentation.covered_slides or [])
        slides = [
            SlideItem(
                index=idx,
                title=title,
                is_covered=(idx in covered_set),
                is_current=(idx == presentation.current_slide_index and presentation.status == "in_progress"),
            )
            for idx, title in enumerate(outline)
        ]
        return PresentationSlidesResponse(
            presentation_id=presentation.id,
            total_slides=len(outline),
            current_slide_index=presentation.current_slide_index,
            covered_slides=sorted(covered_set),
            slides=slides,
        )

    @classmethod
    async def complete_presentation(
        cls,
        db: AsyncSession,
        presentation_id: uuid.UUID,
        user_id: uuid.UUID,
        data: Optional[PresentationCompleteRequest] = None,
    ) -> PresentationReportResponse:
        """Conclude a presentation, aggregate available audio/CV metrics, and persist its report."""
        presentation = await cls.get_presentation_by_id(db, presentation_id, user_id)
        if presentation.status != "in_progress":
            raise BadRequestException(
                f"Cannot complete presentation in '{presentation.status}' status (must be 'in_progress')"
            )

        if data and data.audio_recording_id:
            rec_res = await db.execute(
                select(AudioRecording).where(AudioRecording.id == data.audio_recording_id)
            )
            rec = rec_res.scalar_one_or_none()
            if not rec:
                raise NotFoundException("Audio recording not found")
            if rec.user_id != user_id:
                raise ForbiddenException("You do not have permission to attach this recording")
            presentation.audio_recording_id = rec.id

        now = cls._to_utc_now()
        presentation.status = "completed"
        presentation.completed_at = now
        if presentation.started_at:
            started = (
                presentation.started_at
                if presentation.started_at.tzinfo is not None
                else presentation.started_at.replace(tzinfo=timezone.utc)
            )
            presentation.actual_duration_seconds = max(0, int((now - started).total_seconds()))

        await db.commit()
        await db.refresh(presentation)
        return await cls.get_presentation_report(db=db, presentation_id=presentation.id, user_id=user_id)

    @classmethod
    async def get_presentation_report(
        cls,
        db: AsyncSession,
        presentation_id: uuid.UUID,
        user_id: uuid.UUID,
    ) -> PresentationReportResponse:
        """Build or retrieve a presentation assessment report without fabricating missing metrics."""
        presentation = await cls.get_presentation_by_id(db, presentation_id, user_id)

        total_slides = len(presentation.slide_outline or [])
        covered_count = len(set(presentation.covered_slides or []))
        slide_coverage_ratio = round(covered_count / total_slides, 4) if total_slides > 0 else 0.0

        # Speech analysis if an audio recording was attached
        speech_schema: Optional[SpeechReportResponse] = None
        if presentation.audio_recording_id:
            rec_res = await db.execute(
                select(AudioRecording)
                .where(AudioRecording.id == presentation.audio_recording_id)
                .options(selectinload(AudioRecording.speech_analysis))
            )
            rec = rec_res.scalar_one_or_none()
            if rec and rec.speech_analysis:
                speech_schema = AudioService.build_speech_report(rec.id, rec.speech_analysis)

        # Latest head-orientation & gesture records
        head_res = await db.execute(
            select(HeadOrientationRecord)
            .where(HeadOrientationRecord.presentation_id == presentation.id)
            .order_by(HeadOrientationRecord.created_at.desc())
            .limit(1)
        )
        head_rec = head_res.scalar_one_or_none()
        head_schema = HeadOrientationSummaryResponse.model_validate(head_rec) if head_rec else None

        gesture_res = await db.execute(
            select(GestureObservationRecord)
            .where(GestureObservationRecord.presentation_id == presentation.id)
            .order_by(GestureObservationRecord.created_at.desc())
            .limit(1)
        )
        gesture_rec = gesture_res.scalar_one_or_none()
        gesture_schema = (
            GestureObservationSummaryResponse.model_validate(gesture_rec) if gesture_rec else None
        )

        missing_metrics: List[str] = []
        strengths: List[str] = []
        suggestions: List[str] = []

        if slide_coverage_ratio >= 0.8:
            strengths.append(f"Covered {covered_count}/{total_slides} planned slides ({slide_coverage_ratio:.0%}).")
        else:
            suggestions.append(
                f"Slide coverage was {covered_count}/{total_slides}; ensure all planned sections are addressed."
            )

        pacing_status: Optional[str] = None
        if speech_schema and speech_schema.processing_status == "completed":
            wpm = speech_schema.words_per_minute or 0.0
            if 110.0 <= wpm <= 160.0:
                pacing_status = "balanced"
                strengths.append(f"Speaking pace ({wpm:.1f} WPM) is within the balanced 110–160 WPM range.")
            elif wpm < 110.0:
                pacing_status = "slow"
                suggestions.append(f"Speaking pace ({wpm:.1f} WPM) is relatively slow; aim for 110–160 WPM.")
            else:
                pacing_status = "fast"
                suggestions.append(f"Speaking pace ({wpm:.1f} WPM) is fast; add brief transitions between slides.")

            if (speech_schema.filler_words_per_minute or 0.0) > 6.0:
                suggestions.append(
                    f"Reduce filler words ({speech_schema.filler_words_per_minute:.1f}/min) during transitions."
                )
        else:
            missing_metrics.append("speech_analysis")

        if head_schema is None or head_schema.valid_samples == 0:
            missing_metrics.append("head_orientation")
        elif (head_schema.facing_camera_ratio or 0.0) >= 0.7:
            strengths.append(
                f"Head orientation faced toward camera in {head_schema.facing_camera_ratio:.0%} of valid samples."
            )

        if gesture_schema is None or gesture_schema.total_samples == 0:
            missing_metrics.append("gesture_observations")

        report = PresentationReportResponse(
            presentation=PresentationResponse.model_validate(presentation),
            slide_coverage_ratio=slide_coverage_ratio,
            slides_covered_count=covered_count,
            total_slides_count=total_slides,
            pacing_status=pacing_status,
            speech_analysis=speech_schema,
            head_orientation=head_schema,
            gesture_observations=gesture_schema,
            missing_metrics=missing_metrics,
            strengths=strengths,
            improvement_suggestions=suggestions,
        )

        # Persist report snapshot when completed
        if presentation.status == "completed":
            presentation.persisted_report = report.model_dump(mode="json")
            await db.commit()

        return report
