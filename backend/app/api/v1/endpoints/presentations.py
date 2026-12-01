"""Presentation assessment API endpoints including slide progression and CV telemetry."""

from typing import List, Optional
import uuid
from fastapi import APIRouter, Body, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_db_session
from app.models.user import User
from app.schemas.presentation import (
    PresentationCompleteRequest,
    PresentationCreateRequest,
    PresentationReportResponse,
    PresentationResponse,
    PresentationSlidesResponse,
    SlideProgressRequest,
)
from app.schemas.telemetry import (
    GestureObservationBatchRequest,
    GestureObservationSummaryResponse,
    HeadOrientationBatchRequest,
    HeadOrientationSummaryResponse,
)
from app.services.presentation_service import PresentationService
from app.services.telemetry_service import TelemetryService

router = APIRouter(prefix="/presentations", tags=["Presentation Assessment"])


@router.post(
    "",
    response_model=PresentationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new presentation assessment session",
)
async def create_presentation(
    data: PresentationCreateRequest,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> PresentationResponse:
    """Create a presentation session in 'draft' status with a defined slide outline."""
    session = await PresentationService.create_presentation(db=db, user_id=current_user.id, data=data)
    return PresentationResponse.model_validate(session)


@router.get(
    "",
    response_model=List[PresentationResponse],
    status_code=status.HTTP_200_OK,
    summary="List presentation sessions for authenticated user",
)
async def list_presentations(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> List[PresentationResponse]:
    """Retrieve presentation history belonging to the authenticated user."""
    sessions = await PresentationService.list_user_presentations(
        db=db, user_id=current_user.id, skip=skip, limit=limit
    )
    return [PresentationResponse.model_validate(s) for s in sessions]


@router.get(
    "/{presentation_id}",
    response_model=PresentationResponse,
    status_code=status.HTTP_200_OK,
    summary="Get presentation session details",
)
async def get_presentation(
    presentation_id: uuid.UUID,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> PresentationResponse:
    """Retrieve a specific presentation session with ownership verification."""
    session = await PresentationService.get_presentation_by_id(
        db=db, presentation_id=presentation_id, user_id=current_user.id
    )
    return PresentationResponse.model_validate(session)


@router.post(
    "/{presentation_id}/start",
    response_model=PresentationResponse,
    status_code=status.HTTP_200_OK,
    summary="Start a presentation session",
)
async def start_presentation(
    presentation_id: uuid.UUID,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> PresentationResponse:
    """Transition presentation from 'draft' to 'in_progress' and start session timer."""
    session = await PresentationService.start_presentation(
        db=db, presentation_id=presentation_id, user_id=current_user.id
    )
    return PresentationResponse.model_validate(session)


@router.get(
    "/{presentation_id}/slides",
    response_model=PresentationSlidesResponse,
    status_code=status.HTTP_200_OK,
    summary="Retrieve presentation slide outline and coverage status",
)
async def get_presentation_slides(
    presentation_id: uuid.UUID,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> PresentationSlidesResponse:
    """Retrieve slides, covered indices, and current slide index for an owned presentation."""
    return await PresentationService.get_presentation_slides(
        db=db,
        presentation_id=presentation_id,
        user_id=current_user.id,
    )


@router.post(
    "/{presentation_id}/slides/progress",
    response_model=PresentationResponse,
    status_code=status.HTTP_200_OK,
    summary="Record slide progression during a presentation",
)
async def record_slide_progress(
    presentation_id: uuid.UUID,
    data: SlideProgressRequest,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> PresentationResponse:
    """Record current slide index and track covered slides."""
    session = await PresentationService.record_slide_progress(
        db=db,
        presentation_id=presentation_id,
        user_id=current_user.id,
        slide_index=data.slide_index,
    )
    return PresentationResponse.model_validate(session)


@router.post(
    "/{presentation_id}/telemetry/head-orientation",
    response_model=HeadOrientationSummaryResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit frontend head-orientation telemetry for a presentation",
)
async def submit_presentation_head_orientation(
    presentation_id: uuid.UUID,
    data: HeadOrientationBatchRequest,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> HeadOrientationSummaryResponse:
    """Validate, aggregate, and store head-orientation observations for a presentation."""
    record = await TelemetryService.record_head_orientation(
        db=db,
        user_id=current_user.id,
        data=data,
        presentation_id=presentation_id,
    )
    return HeadOrientationSummaryResponse.model_validate(record)


@router.post(
    "/{presentation_id}/telemetry/gestures",
    response_model=GestureObservationSummaryResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit frontend hand-gesture observations for a presentation",
)
async def submit_presentation_gestures(
    presentation_id: uuid.UUID,
    data: GestureObservationBatchRequest,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> GestureObservationSummaryResponse:
    """Validate, aggregate, and store hand-gesture observations for a presentation."""
    record = await TelemetryService.record_gesture_observations(
        db=db,
        user_id=current_user.id,
        data=data,
        presentation_id=presentation_id,
    )
    return GestureObservationSummaryResponse.model_validate(record)


@router.post(
    "/{presentation_id}/complete",
    response_model=PresentationReportResponse,
    status_code=status.HTTP_200_OK,
    summary="Complete presentation session and generate persisted report",
)
async def complete_presentation(
    presentation_id: uuid.UUID,
    data: Optional[PresentationCompleteRequest] = Body(default=None),
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> PresentationReportResponse:
    """Conclude presentation, aggregate available audio/CV metrics, and persist report."""
    return await PresentationService.complete_presentation(
        db=db,
        presentation_id=presentation_id,
        user_id=current_user.id,
        data=data,
    )


@router.get(
    "/{presentation_id}/report",
    response_model=PresentationReportResponse,
    status_code=status.HTTP_200_OK,
    summary="Retrieve consolidated presentation assessment report",
)
async def get_presentation_report(
    presentation_id: uuid.UUID,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> PresentationReportResponse:
    """Retrieve the presentation report for an owned presentation session."""
    return await PresentationService.get_presentation_report(
        db=db,
        presentation_id=presentation_id,
        user_id=current_user.id,
    )
