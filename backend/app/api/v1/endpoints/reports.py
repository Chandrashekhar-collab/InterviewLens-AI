"""Reporting and candidate progress-card API endpoints."""

from typing import List
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_db_session
from app.models.user import User
from app.schemas.report import CandidateProgressCardResponse, PersonalizedFeedbackReport
from app.services.report_service import ReportService

router = APIRouter(prefix="/reports", tags=["Reports & Progress Card"])


@router.get(
    "/progress-card",
    response_model=CandidateProgressCardResponse,
    status_code=status.HTTP_200_OK,
    summary="Get candidate progress card with Bar and Pie chart datasets",
)
async def get_candidate_progress_card(
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> CandidateProgressCardResponse:
    """Return aggregated candidate KPIs and chart-ready Bar/Pie datasets across sessions."""
    return await ReportService.get_candidate_progress_card(db=db, user_id=current_user.id)


@router.get(
    "/feedback-history",
    response_model=List[PersonalizedFeedbackReport],
    status_code=status.HTTP_200_OK,
    summary="List stored personalized feedback reports for completed interviews",
)
async def list_feedback_history(
    limit: int = Query(20, ge=1, le=50),
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> List[PersonalizedFeedbackReport]:
    """Return personalized feedback reports for the authenticated user's completed interviews."""
    return await ReportService.list_user_feedback_reports(
        db=db,
        user_id=current_user.id,
        limit=limit,
    )
