"""Pydantic v2 schemas for uploaded PPTX/PDF presentation decks and slides."""

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
import uuid
from pydantic import BaseModel, ConfigDict, Field

DeckStatusLiteral = Literal["pending", "processing", "ready", "failed"]
RenderingModeLiteral = Literal["rendered_images", "structured_cards"]


class DeckSlideResponse(BaseModel):
    """Public slide metadata and API asset URLs (never exposes filesystem paths)."""

    id: uuid.UUID
    deck_id: uuid.UUID
    slide_index: int
    title: Optional[str] = None
    extracted_text: Optional[str] = None
    speaker_notes: Optional[str] = None
    width: Optional[int] = None
    height: Optional[int] = None
    has_image: bool = False
    has_thumbnail: bool = False
    image_url: Optional[str] = None
    thumbnail_url: Optional[str] = None
    structured_content: Optional[Dict[str, Any]] = None
    processing_status: str


class DeckResponse(BaseModel):
    """Public deck summary returned on upload and list endpoints."""

    id: uuid.UUID
    user_id: uuid.UUID
    title: str
    original_filename: str
    file_format: str
    file_size_bytes: int
    processing_status: str
    rendering_mode: Optional[str] = None
    slide_count: int
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DeckDetailResponse(DeckResponse):
    """Detailed deck response including ordered slides."""

    slides: List[DeckSlideResponse] = Field(default_factory=list)


class DeckDeleteResponse(BaseModel):
    """Confirmation returned after deleting a deck and its stored assets."""

    id: uuid.UUID
    message: str
