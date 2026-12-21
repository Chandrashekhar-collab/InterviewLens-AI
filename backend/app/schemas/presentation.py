"""Pydantic v2 schemas for presentation assessment lifecycle and reporting."""

from datetime import datetime
from typing import List, Optional
import uuid
from pydantic import BaseModel, ConfigDict, Field

from app.schemas.audio import SpeechReportResponse
from app.schemas.telemetry import (
    GestureObservationSummaryResponse,
    HeadOrientationSummaryResponse,
)


class PresentationCreateRequest(BaseModel):
    """Request payload for creating a new presentation assessment session."""

    title: str = Field(..., min_length=1, max_length=200)
    topic: str = Field(..., min_length=3, max_length=300)
    target_audience: str = Field("technical_panel", min_length=2, max_length=150)
    target_duration_seconds: int = Field(300, ge=30, le=3600)
    slide_outline: Optional[List[str]] = Field(None, min_length=1, max_length=50)
    deck_id: Optional[uuid.UUID] = Field(
        None,
        description="Optional uploaded presentation deck ID to bind slides from",
    )


class SlideProgressRequest(BaseModel):
    """Request payload for recording slide progression during a presentation."""

    slide_index: int = Field(..., ge=0, description="0-based index into slide_outline")


class SlideItem(BaseModel):
    """Single slide entry with coverage and active status."""

    index: int
    title: str
    is_covered: bool
    is_current: bool


class PresentationSlidesResponse(BaseModel):
    """Structured slide outline and coverage state for a presentation session."""

    presentation_id: uuid.UUID
    total_slides: int
    current_slide_index: int
    covered_slides: List[int] = Field(default_factory=list)
    slides: List[SlideItem] = Field(default_factory=list)


class PresentationCompleteRequest(BaseModel):
    """Optional payload when concluding a presentation session."""

    audio_recording_id: Optional[uuid.UUID] = Field(
        None,
        description="Optional uploaded & analyzed audio recording ID for speech metrics",
    )


class PresentationResponse(BaseModel):
    """Summary representation of a presentation session."""

    id: uuid.UUID
    user_id: uuid.UUID
    title: str
    topic: str
    target_audience: str
    target_duration_seconds: int
    slide_outline: List[str]
    covered_slides: List[int]
    current_slide_index: int
    status: str
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    actual_duration_seconds: Optional[int] = None
    audio_recording_id: Optional[uuid.UUID] = None
    deck_id: Optional[uuid.UUID] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PresentationReportResponse(BaseModel):
    """Consolidated presentation assessment report separating content, audio, and CV metrics."""

    presentation: PresentationResponse
    slide_coverage_ratio: float
    slides_covered_count: int
    total_slides_count: int
    pacing_status: Optional[str] = None
    speech_analysis: Optional[SpeechReportResponse] = None
    head_orientation: Optional[HeadOrientationSummaryResponse] = None
    gesture_observations: Optional[GestureObservationSummaryResponse] = None
    missing_metrics: List[str] = Field(default_factory=list)
    strengths: List[str] = Field(default_factory=list)
    improvement_suggestions: List[str] = Field(default_factory=list)
