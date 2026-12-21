"""API v1 master router aggregating all sub-routers."""

from fastapi import APIRouter
from app.api.v1.endpoints import audio, auth, decks, evaluations, health, interviews, presentations, reports

api_router = APIRouter()

# Include endpoint routers
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(interviews.router)
api_router.include_router(audio.router)
api_router.include_router(evaluations.router)
api_router.include_router(presentations.router)
api_router.include_router(decks.router)
api_router.include_router(reports.router)
