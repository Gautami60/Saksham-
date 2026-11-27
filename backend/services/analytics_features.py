"""Service 5: Analytics & Feature Service (Personal baselines & Recovery Debt Index)."""

from fastapi import APIRouter
from backend.shared.store import RECOVERY_TRAJECTORY_STORE

router = APIRouter()


@router.get("/recovery-trajectory")
def get_recovery_trajectory():
    return RECOVERY_TRAJECTORY_STORE

