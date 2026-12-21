"""API endpoints for secure PPTX/PDF deck upload, listing, slide viewing, and deletion."""

from typing import List, Optional
import uuid
from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_db_session
from app.models.user import User
from app.schemas.deck import DeckDeleteResponse, DeckDetailResponse, DeckResponse
from app.services.deck_service import DeckService

router = APIRouter(prefix="/decks", tags=["Presentation Decks"])


@router.post(
    "/upload",
    response_model=DeckResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload and process a PPTX or PDF presentation deck",
)
async def upload_deck(
    file: UploadFile = File(..., description="Presentation file (.pptx or .pdf, max 25 MB, max 40 slides)"),
    title: Optional[str] = Form(None, max_length=200, description="Optional deck title"),
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> DeckResponse:
    """Upload, validate, and process a PPTX or PDF deck for presentation sessions."""
    deck = await DeckService.upload_and_process_deck(
        db=db,
        user_id=current_user.id,
        file=file,
        title=title,
    )
    return DeckResponse.model_validate(deck)


@router.get(
    "",
    response_model=List[DeckResponse],
    status_code=status.HTTP_200_OK,
    summary="List uploaded presentation decks for the authenticated user",
)
async def list_decks(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> List[DeckResponse]:
    """Return paginated presentation decks owned by the current user."""
    decks = await DeckService.list_user_decks(
        db=db,
        user_id=current_user.id,
        skip=skip,
        limit=limit,
    )
    return [DeckResponse.model_validate(d) for d in decks]


@router.get(
    "/{deck_id}",
    response_model=DeckDetailResponse,
    status_code=status.HTTP_200_OK,
    summary="Retrieve deck metadata and ordered slide details",
)
async def get_deck(
    deck_id: uuid.UUID,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> DeckDetailResponse:
    """Retrieve an owned deck and its 0-based ordered slides (404 if missing or non-owned)."""
    return await DeckService.get_deck_detail(
        db=db,
        deck_id=deck_id,
        user_id=current_user.id,
    )


@router.get(
    "/{deck_id}/slides/{slide_index}/image",
    status_code=status.HTTP_200_OK,
    summary="Stream rendered slide PNG image",
)
async def get_slide_image(
    deck_id: uuid.UUID,
    slide_index: int,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> FileResponse:
    """Stream the protected full-size slide PNG for an owned deck."""
    asset_path = await DeckService.get_slide_asset_path(
        db=db,
        deck_id=deck_id,
        slide_index=slide_index,
        user_id=current_user.id,
        kind="image",
    )
    return FileResponse(path=asset_path, media_type="image/png")


@router.get(
    "/{deck_id}/slides/{slide_index}/thumbnail",
    status_code=status.HTTP_200_OK,
    summary="Stream rendered slide thumbnail PNG image",
)
async def get_slide_thumbnail(
    deck_id: uuid.UUID,
    slide_index: int,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> FileResponse:
    """Stream the protected thumbnail PNG for an owned deck."""
    asset_path = await DeckService.get_slide_asset_path(
        db=db,
        deck_id=deck_id,
        slide_index=slide_index,
        user_id=current_user.id,
        kind="thumbnail",
    )
    return FileResponse(path=asset_path, media_type="image/png")


@router.delete(
    "/{deck_id}",
    response_model=DeckDeleteResponse,
    status_code=status.HTTP_200_OK,
    summary="Delete an owned presentation deck and its stored assets",
)
async def delete_deck(
    deck_id: uuid.UUID,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> DeckDeleteResponse:
    """Delete an owned presentation deck and clean up associated files."""
    await DeckService.delete_deck(db=db, deck_id=deck_id, user_id=current_user.id)
    return DeckDeleteResponse(id=deck_id, message="Presentation deck deleted")
