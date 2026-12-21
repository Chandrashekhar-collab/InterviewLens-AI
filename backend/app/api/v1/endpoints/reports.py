"""Reporting and candidate progress-card API endpoints."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_db_session
from app.models.user import User
from app.schemas.report import CandidateProgressCardResponse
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
