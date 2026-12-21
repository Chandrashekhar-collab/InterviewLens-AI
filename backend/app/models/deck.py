"""SQLAlchemy models for user-uploaded PPTX/PDF presentation decks and slides."""

from typing import TYPE_CHECKING, Any, Dict, List, Optional
import uuid
from sqlalchemy import ForeignKey, Integer, JSON, String, Text, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.user import User


class PresentationDeck(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Stores metadata, processing state, and internal storage reference for an uploaded deck."""

    __tablename__ = "presentation_decks"

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    file_format: Mapped[str] = mapped_column(String(20), nullable=False)  # pptx | pdf
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    stored_filename: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    storage_dir: Mapped[str] = mapped_column(String(500), nullable=False)
    processing_status: Mapped[str] = mapped_column(
        String(20),
        default="pending",  # pending | processing | ready | failed
        index=True,
        nullable=False,
    )
    rendering_mode: Mapped[Optional[str]] = mapped_column(
        String(30),
        nullable=True,  # rendered_images | structured_cards
    )
    slide_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    user: Mapped["User"] = relationship("User")
    slides: Mapped[List["PresentationSlide"]] = relationship(
        "PresentationSlide",
        back_populates="deck",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="PresentationSlide.slide_index",
    )


class PresentationSlide(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Stores per-slide extracted text, notes, dimensions, and rendered asset filenames."""

    __tablename__ = "presentation_slides"
    __table_args__ = (
        UniqueConstraint("deck_id", "slide_index", name="uq_deck_slide_index"),
    )

    deck_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("presentation_decks.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    slide_index: Mapped[int] = mapped_column(Integer, nullable=False)  # 0-based
    title: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)
    extracted_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    speaker_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    width: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    height: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    image_filename: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    thumbnail_filename: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    structured_content: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    processing_status: Mapped[str] = mapped_column(
        String(20),
        default="pending",  # pending | ready | failed
        nullable=False,
    )

    deck: Mapped["PresentationDeck"] = relationship("PresentationDeck", back_populates="slides")
