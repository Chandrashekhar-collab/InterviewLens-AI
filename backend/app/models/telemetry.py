"""SQLAlchemy models for frontend-derived head-orientation and gesture telemetry."""

from typing import Dict, Optional
import uuid
from sqlalchemy import Float, ForeignKey, Integer, JSON, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class HeadOrientationRecord(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Aggregated head-orientation measurements submitted by the frontend CV pipeline."""

    __tablename__ = "head_orientation_records"

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    interview_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("interviews.id", ondelete="CASCADE"),
        index=True,
        nullable=True,
    )
    presentation_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("presentation_sessions.id", ondelete="CASCADE"),
        index=True,
        nullable=True,
    )
    source: Mapped[str] = mapped_column(
        String(100),
        default="mediapipe_face_landmarker",
        nullable=False,
    )
    total_samples: Mapped[int] = mapped_column(Integer, nullable=False)
    valid_samples: Mapped[int] = mapped_column(Integer, nullable=False)
    measurement_coverage: Mapped[float] = mapped_column(Float, nullable=False)
    avg_yaw_deg: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    avg_pitch_deg: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    avg_roll_deg: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    facing_camera_ratio: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    direction_changes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    tracking_interruptions: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    avg_confidence: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    recorded_start_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    recorded_end_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    limitation_note: Mapped[str] = mapped_column(Text, nullable=False)


class GestureObservationRecord(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Aggregated hand-gesture observations submitted by the frontend CV pipeline."""

    __tablename__ = "gesture_observation_records"

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    interview_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("interviews.id", ondelete="CASCADE"),
        index=True,
        nullable=True,
    )
    presentation_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("presentation_sessions.id", ondelete="CASCADE"),
        index=True,
        nullable=True,
    )
    source: Mapped[str] = mapped_column(
        String(100),
        default="mediapipe_hands",
        nullable=False,
    )
    total_samples: Mapped[int] = mapped_column(Integer, nullable=False)
    valid_samples: Mapped[int] = mapped_column(Integer, nullable=False)
    tracking_coverage: Mapped[float] = mapped_column(Float, nullable=False)
    avg_visible_hands: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    hand_visibility_ratio: Mapped[float] = mapped_column(Float, nullable=False)
    recognized_gestures_breakdown: Mapped[Dict[str, int]] = mapped_column(
        JSON,
        default=dict,
        nullable=False,
    )
    total_gesture_events: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    movement_observations_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    tracking_interruptions: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    avg_confidence: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    recorded_start_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    recorded_end_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    limitation_note: Mapped[str] = mapped_column(Text, nullable=False)
