"""PresentationSession SQLAlchemy model for dedicated presentation assessments."""

from datetime import datetime
from typing import Any, Dict, List, Optional
import uuid
from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class PresentationSession(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Stores presentation configuration, slide progression, timing, and persisted report."""

    __tablename__ = "presentation_sessions"

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    topic: Mapped[str] = mapped_column(String(300), nullable=False)
    target_audience: Mapped[str] = mapped_column(
        String(150),
        default="technical_panel",
        nullable=False,
    )
    target_duration_seconds: Mapped[int] = mapped_column(
        Integer,
        default=300,
        nullable=False,
    )
    slide_outline: Mapped[List[str]] = mapped_column(
        JSON,
        default=list,
        nullable=False,
    )
    covered_slides: Mapped[List[int]] = mapped_column(
        JSON,
        default=list,
        nullable=False,
    )
    current_slide_index: Mapped[int] = mapped_column(
        Integer,
        default=0,
        nullable=False,
    )
    status: Mapped[str] = mapped_column(
        String(20),
        default="draft",  # draft, in_progress, completed, abandoned
        index=True,
        nullable=False,
    )
    started_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    completed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    actual_duration_seconds: Mapped[Optional[int]] = mapped_column(
        Integer,
        nullable=True,
    )
    audio_recording_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("audio_recordings.id", ondelete="SET NULL"),
        nullable=True,
    )
    deck_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("presentation_decks.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    persisted_report: Mapped[Optional[Dict[str, Any]]] = mapped_column(
        JSON,
        nullable=True,
    )
