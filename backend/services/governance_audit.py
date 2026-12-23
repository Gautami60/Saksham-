"""Service 10: Governance & Audit Service (persistent consents & append-only audit logs)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from core.security import get_client_ip, record_audit_event, require_roles, utcnow
from core.serializers import serialize_audit_event, serialize_consent
from db.models import AuditEvent, ConsentRecord, User
from db.session import get_db

router = APIRouter()


class ConsentUpdatePayload(BaseModel):
    granted: bool


@router.get("/consents")
def list_consents(
    request: Request,
    current_user: User = Depends(require_roles("personnel")),
    db: Session = Depends(get_db),
):
    if not current_user.personnel_id:
        return []
    rows = db.scalars(
        select(ConsentRecord)
        .where(ConsentRecord.personnel_id == current_user.personnel_id)
        .order_by(ConsentRecord.consent_code.asc())
    ).all()
    record_audit_event(
        db,
        actor=current_user,
        action="READ_OWN_CONSENTS",
        target_resource="CONSENT_LEDGER",
        purpose_code="CONSENT_MANAGEMENT",
        outcome="Authorized",
        client_ip=get_client_ip(request),
    )
    return [serialize_consent(c) for c in rows]


@router.patch("/consents/{consent_code}")
def update_consent(
    consent_code: str,
    payload: ConsentUpdatePayload,
    request: Request,
    current_user: User = Depends(require_roles("personnel")),
    db: Session = Depends(get_db),
):
    if not current_user.personnel_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No personnel profile linked.")

    consent = db.scalar(
        select(ConsentRecord).where(
            ConsentRecord.personnel_id == current_user.personnel_id,
            ConsentRecord.consent_code == consent_code,
        )
    )
    if not consent:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consent record not found.")

    if not consent.voluntary:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mandatory operational consent cannot be toggled directly.",
        )

    consent.granted = payload.granted
    consent.updated_at = utcnow()
    db.commit()
    db.refresh(consent)

    record_audit_event(
        db,
        actor=current_user,
        action="CONSENT_GRANTED" if payload.granted else "CONSENT_REVOKED",
        target_resource=consent.consent_code,
        purpose_code="CONSENT_MANAGEMENT",
        outcome="Authorized",
        client_ip=get_client_ip(request),
    )
    return {"ok": True, "consent": serialize_consent(consent)}


@router.get("/audit-logs")
def list_audit_logs(
    current_user: User = Depends(require_roles("system_admin", "ml_governance")),
    db: Session = Depends(get_db),
):
    rows = db.scalars(select(AuditEvent).order_by(AuditEvent.created_at.desc()).limit(200)).all()
    return [serialize_audit_event(e) for e in rows]
