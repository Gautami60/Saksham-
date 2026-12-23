"""Service 2: Personnel Service (PostgreSQL-backed with strict RBAC/ABAC & IDOR checks)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from core.security import (
    assert_can_access_personnel,
    get_client_ip,
    record_audit_event,
    require_roles,
)
from core.serializers import serialize_personnel
from db.models import ConsentRecord, Personnel, ReviewCase, User
from db.session import get_db

router = APIRouter()


def _is_wellness_consent_active(db: Session, personnel_id) -> bool:
    consent = db.scalar(
        select(ConsentRecord).where(
            ConsentRecord.personnel_id == personnel_id,
            ConsentRecord.consent_code == "CNS-01",
        )
    )
    return bool(consent and consent.granted)


@router.get("")
def list_personnel(
    request: Request,
    current_user: User = Depends(require_roles("personnel", "welfare_officer", "clinical_professional")),
    db: Session = Depends(get_db),
):
    if current_user.role == "personnel":
        if not current_user.personnel_id:
            return []
        rows = db.scalars(select(Personnel).where(Personnel.id == current_user.personnel_id)).all()
    elif current_user.role == "welfare_officer":
        rows = db.scalars(select(Personnel).where(Personnel.assigned_officer_id == current_user.id)).all()
    else:
        # Clinical professional: only personnel with an explicitly assigned Level 3–4 referral
        referred_ids = select(ReviewCase.personnel_id).where(
            ReviewCase.clinical_assignee_id == current_user.id,
            ReviewCase.recommended_level >= 3,
        )
        rows = db.scalars(select(Personnel).where(Personnel.id.in_(referred_ids))).all()

    record_audit_event(
        db,
        actor=current_user,
        action="READ_PERSONNEL_DIRECTORY",
        target_resource=f"COUNT:{len(rows)}",
        purpose_code="WELFARE_OVERSIGHT",
        outcome="Authorized",
        client_ip=get_client_ip(request),
    )
    return [serialize_personnel(p, _is_wellness_consent_active(db, p.id)) for p in rows]


@router.get("/{pseudonym_id}")
def get_personnel_by_pseudonym(
    pseudonym_id: str,
    request: Request,
    current_user: User = Depends(require_roles("personnel", "welfare_officer", "clinical_professional")),
    db: Session = Depends(get_db),
):
    person = db.scalar(select(Personnel).where(Personnel.pseudonym_id == pseudonym_id))
    if not person:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Personnel record not found.")

    assert_can_access_personnel(current_user, person, request, db)

    record_audit_event(
        db,
        actor=current_user,
        action="READ_PERSONNEL_PROFILE",
        target_resource=person.pseudonym_id,
        purpose_code="WELFARE_OVERSIGHT",
        outcome="Authorized",
        client_ip=get_client_ip(request),
    )
    return serialize_personnel(person, _is_wellness_consent_active(db, person.id))
