"""Service 5: Analytics & Feature Service — deterministic load, fatigue & recovery calculations."""

from __future__ import annotations

from dataclasses import asdict

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from core.intelligence import compute_operational_load, compute_recovery_trajectory
from core.security import assert_can_access_personnel, get_client_ip, record_audit_event, require_roles
from core.thresholds import DEFAULT_THRESHOLDS
from db.models import Personnel, User
from db.session import get_db

router = APIRouter()


def _resolve_target_person(
    db: Session,
    current_user: User,
    pseudonym_id: str | None,
    request: Request,
) -> Personnel | None:
    if current_user.role == "personnel":
        if not current_user.personnel_id:
            return None
        own = db.get(Personnel, current_user.personnel_id)
        if pseudonym_id and own and own.pseudonym_id != pseudonym_id:
            other = db.scalar(select(Personnel).where(Personnel.pseudonym_id == pseudonym_id))
            if other:
                assert_can_access_personnel(current_user, other, request, db)
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
        return own

    if pseudonym_id:
        person = db.scalar(select(Personnel).where(Personnel.pseudonym_id == pseudonym_id))
        if not person:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Personnel record not found.")
        assert_can_access_personnel(current_user, person, request, db)
        return person

    if current_user.role == "welfare_officer":
        return db.scalar(select(Personnel).where(Personnel.assigned_officer_id == current_user.id))
    return None


@router.get("/thresholds")
def get_configured_thresholds(
    current_user: User = Depends(
        require_roles("personnel", "welfare_officer", "clinical_professional", "ml_governance", "system_admin")
    ),
):
    return {
        "disclaimer": "Exhibition operational heuristics only — not clinically validated thresholds.",
        "thresholds": asdict(DEFAULT_THRESHOLDS),
    }


@router.get("/operational-load")
def get_operational_load(
    request: Request,
    pseudonym_id: str | None = Query(default=None),
    current_user: User = Depends(require_roles("personnel", "welfare_officer", "clinical_professional")),
    db: Session = Depends(get_db),
):
    person = _resolve_target_person(db, current_user, pseudonym_id, request)
    if not person:
        return {"fieldState": "Missing", "message": "No accessible personnel record found."}

    result = compute_operational_load(db, person)
    record_audit_event(
        db,
        actor=current_user,
        action="READ_OPERATIONAL_LOAD_ANALYTICS",
        target_resource=person.pseudonym_id,
        purpose_code="WELFARE_ANALYTICS",
        outcome="Authorized",
        client_ip=get_client_ip(request),
    )
    return result


@router.get("/recovery-trajectory")
def get_recovery_trajectory(
    request: Request,
    pseudonym_id: str | None = Query(default=None),
    current_user: User = Depends(require_roles("personnel", "welfare_officer", "clinical_professional")),
    db: Session = Depends(get_db),
):
    person = _resolve_target_person(db, current_user, pseudonym_id, request)
    if not person:
        return {"fieldState": "Missing", "trajectory": "Insufficient Data", "points": []}

    result = compute_recovery_trajectory(db, person)
    record_audit_event(
        db,
        actor=current_user,
        action="READ_RECOVERY_TRAJECTORY",
        target_resource=person.pseudonym_id,
        purpose_code="WELFARE_ANALYTICS",
        outcome="Authorized",
        client_ip=get_client_ip(request),
    )
    return result
