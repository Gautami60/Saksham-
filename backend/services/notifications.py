"""Service 11: Notification Service (Authorized alerts & follow-ups)."""

from fastapi import APIRouter
from shared.store import NOTIFICATIONS_STORE

router = APIRouter()


@router.get("")
def list_notifications():
    return NOTIFICATIONS_STORE

