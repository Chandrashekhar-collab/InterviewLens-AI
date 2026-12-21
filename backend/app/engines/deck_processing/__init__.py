"""Secure PPTX/PDF validation, extraction, and bounded rendering engine."""

from app.engines.deck_processing.processor import DeckProcessor
from app.engines.deck_processing.validator import DeckUploadValidator

__all__ = ["DeckUploadValidator", "DeckProcessor"]
