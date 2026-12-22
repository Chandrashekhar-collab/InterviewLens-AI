"""Reporting and candidate progress-card API endpoints."""

from typing import List
import uuid
from fastapi import APIRouter, Depends, Query, Response, status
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


@router.get(
    "/{report_id}/download",
    status_code=status.HTTP_200_OK,
    summary="Download completed interview or presentation report as PDF or DOCX",
)
async def download_report(
    report_id: uuid.UUID,
    format: str = Query("pdf", description="Export format: pdf or docx"),
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> Response:
    """Generate and download a completed interview or presentation report in PDF or DOCX format."""
    content, media_type, filename = await ReportService.generate_downloadable_report(
        db=db,
        report_id=report_id,
        user=current_user,
        file_format=format,
    )
    return Response(
        content=content,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
    )
