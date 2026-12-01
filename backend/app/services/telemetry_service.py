"""Service layer for validating and persisting head-orientation and gesture telemetry."""

from typing import Optional
import uuid
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import BadRequestException, ForbiddenException, NotFoundException
from app.engines.telemetry import GestureObservationAggregator, HeadOrientationAggregator
from app.models.interview import Interview
from app.models.presentation import PresentationSession
from app.models.telemetry import GestureObservationRecord, HeadOrientationRecord
from app.schemas.telemetry import (
    GestureObservationBatchRequest,
    HeadOrientationBatchRequest,
)


class TelemetryService:
    """Stores and retrieves frontend-derived head-orientation and gesture summaries."""

    ALLOWED_STATUSES = {"in_progress", "completed"}

    @classmethod
    async def _verify_interview_owner(
        cls,
        db: AsyncSession,
        interview_id: uuid.UUID,
        user_id: uuid.UUID,
    ) -> Interview:
        res = await db.execute(select(Interview).where(Interview.id == interview_id))
        interview = res.scalar_one_or_none()
        if not interview:
            raise NotFoundException("Interview session not found")
        if interview.user_id != user_id:
            raise ForbiddenException("You do not have access to this interview session")
        if interview.status not in cls.ALLOWED_STATUSES:
            raise BadRequestException(
                f"Cannot attach telemetry when interview is in '{interview.status}' status"
            )
        return interview

    @classmethod
    async def _verify_presentation_owner(
        cls,
        db: AsyncSession,
        presentation_id: uuid.UUID,
        user_id: uuid.UUID,
    ) -> PresentationSession:
        res = await db.execute(
            select(PresentationSession).where(PresentationSession.id == presentation_id)
        )
        presentation = res.scalar_one_or_none()
        if not presentation:
            raise NotFoundException("Presentation session not found")
        if presentation.user_id != user_id:
            raise ForbiddenException("You do not have access to this presentation session")
        if presentation.status not in cls.ALLOWED_STATUSES:
            raise BadRequestException(
                f"Cannot attach telemetry when presentation is in '{presentation.status}' status"
            )
        return presentation

    @classmethod
    async def record_head_orientation(
        cls,
        db: AsyncSession,
        user_id: uuid.UUID,
        data: HeadOrientationBatchRequest,
        interview_id: Optional[uuid.UUID] = None,
        presentation_id: Optional[uuid.UUID] = None,
    ) -> HeadOrientationRecord:
        """Aggregate and persist head-orientation telemetry for an owned session."""
        if interview_id is not None:
            await cls._verify_interview_owner(db, interview_id, user_id)
        if presentation_id is not None:
            await cls._verify_presentation_owner(db, presentation_id, user_id)

        agg = HeadOrientationAggregator.aggregate([s.model_dump() for s in data.samples])
        record = HeadOrientationRecord(
            user_id=user_id,
            interview_id=interview_id,
            presentation_id=presentation_id,
            source=data.source,
            **agg,
        )
        db.add(record)
        await db.commit()
        await db.refresh(record)
        return record

    @classmethod
    async def record_gesture_observations(
        cls,
        db: AsyncSession,
        user_id: uuid.UUID,
        data: GestureObservationBatchRequest,
        interview_id: Optional[uuid.UUID] = None,
        presentation_id: Optional[uuid.UUID] = None,
    ) -> GestureObservationRecord:
        """Aggregate and persist hand-gesture telemetry for an owned session."""
        if interview_id is not None:
            await cls._verify_interview_owner(db, interview_id, user_id)
        if presentation_id is not None:
            await cls._verify_presentation_owner(db, presentation_id, user_id)

        agg = GestureObservationAggregator.aggregate([s.model_dump() for s in data.samples])
        record = GestureObservationRecord(
            user_id=user_id,
            interview_id=interview_id,
            presentation_id=presentation_id,
            source=data.source,
            **agg,
        )
        db.add(record)
        await db.commit()
        await db.refresh(record)
        return record
