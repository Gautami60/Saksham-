"""Service 12: Device Integration Service — P1 (optional, consent-gated)."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from core.security import require_roles
from db.models import ConsentRecord, User
from db.session import get_db

router = APIRouter()


@router.get("/signals")
def list_optional_signals(
    current_user: User = Depends(require_roles("personnel", "system_admin")),
    db: Session = Depends(get_db),
):
    if current_user.role == "system_admin":
        # System Admin receives metadata only, never individual physiological values
        return {"optional": True, "enrolled": False, "signals": []}

    if not current_user.personnel_id:
        return {"optional": True, "enrolled": False, "signals": []}

    consent = db.scalar(
        select(ConsentRecord).where(
            ConsentRecord.personnel_id == current_user.personnel_id,
            ConsentRecord.consent_code == "CNS-03",
        )
    )
    if not consent or not consent.granted:
        return {"optional": True, "enrolled": False, "signals": []}

    return {"optional": True, "enrolled": True, "signals": []}
