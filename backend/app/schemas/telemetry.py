"""Pydantic v2 schemas for head-orientation and gesture telemetry payloads."""

from datetime import datetime
from typing import Dict, List, Optional
import uuid
from pydantic import BaseModel, ConfigDict, Field


class HeadOrientationSample(BaseModel):
    """Single timestamped head-pose measurement from frontend MediaPipe Face Landmarker."""

    timestamp_ms: int = Field(..., ge=0, description="Monotonic client timestamp in milliseconds")
    face_detected: bool = Field(..., description="Whether a face landmark mesh was detected")
    yaw_deg: Optional[float] = Field(None, ge=-180.0, le=180.0)
    pitch_deg: Optional[float] = Field(None, ge=-180.0, le=180.0)
    roll_deg: Optional[float] = Field(None, ge=-180.0, le=180.0)
    confidence: Optional[float] = Field(None, ge=0.0, le=1.0)


class HeadOrientationBatchRequest(BaseModel):
    """Batch of head-orientation samples collected during an interview or presentation."""

    source: str = Field("mediapipe_face_landmarker", min_length=2, max_length=100)
    samples: List[HeadOrientationSample] = Field(..., min_length=1, max_length=5000)


class HeadOrientationSummaryResponse(BaseModel):
    """Aggregated head-orientation metrics for a session."""

    id: uuid.UUID
    user_id: uuid.UUID
    interview_id: Optional[uuid.UUID] = None
    presentation_id: Optional[uuid.UUID] = None
    source: str
    total_samples: int
    valid_samples: int
    measurement_coverage: float
    avg_yaw_deg: Optional[float] = None
    avg_pitch_deg: Optional[float] = None
    avg_roll_deg: Optional[float] = None
    facing_camera_ratio: Optional[float] = None
    direction_changes: int
    tracking_interruptions: int
    avg_confidence: Optional[float] = None
    recorded_start_ms: Optional[int] = None
    recorded_end_ms: Optional[int] = None
    limitation_note: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class GestureObservationSample(BaseModel):
    """Single timestamped hand-gesture measurement from frontend MediaPipe Hands."""

    timestamp_ms: int = Field(..., ge=0, description="Monotonic client timestamp in milliseconds")
    visible_hands_count: int = Field(..., ge=0, le=2)
    recognized_gesture: Optional[str] = Field(None, max_length=64)
    confidence: Optional[float] = Field(None, ge=0.0, le=1.0)
    movement_detected: bool = Field(False)


class GestureObservationBatchRequest(BaseModel):
    """Batch of hand-gesture observations collected during an interview or presentation."""

    source: str = Field("mediapipe_hands", min_length=2, max_length=100)
    samples: List[GestureObservationSample] = Field(..., min_length=1, max_length=5000)


class GestureObservationSummaryResponse(BaseModel):
    """Aggregated hand-gesture metrics for a session."""

    id: uuid.UUID
    user_id: uuid.UUID
    interview_id: Optional[uuid.UUID] = None
    presentation_id: Optional[uuid.UUID] = None
    source: str
    total_samples: int
    valid_samples: int
    tracking_coverage: float
    avg_visible_hands: Optional[float] = None
    hand_visibility_ratio: float
    recognized_gestures_breakdown: Dict[str, int] = Field(default_factory=dict)
    total_gesture_events: int
    movement_observations_count: int
    tracking_interruptions: int
    avg_confidence: Optional[float] = None
    recorded_start_ms: Optional[int] = None
    recorded_end_ms: Optional[int] = None
    limitation_note: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
