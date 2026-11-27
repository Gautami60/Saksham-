"""Service 12: Device Integration Service — P1 (Optional physiological normalization)."""

from fastapi import APIRouter
from backend.shared.store import WEARABLE_SIGNALS_STORE

router = APIRouter()


@router.get("/signals")
def list_optional_signals():
    return WEARABLE_SIGNALS_STORE

