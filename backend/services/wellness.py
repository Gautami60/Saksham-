"""Service 4: Wellness Service (consent-enforced check-ins & deterministic safety pathway)."""

from __future__ import annotations

import uuid
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from core.security import (
    assert_can_access_personnel,
    get_client_ip,
    record_audit_event,
    require_roles,
)
from core.serializers import serialize_checkin
from db.models import ConsentRecord, Notification, Personnel, ReviewCase, User, WellnessCheckIn
from db.session import get_db

router = APIRouter()


class WellnessCheckInPayload(BaseModel):
    id: str | None = Field(default=None, max_length=64)
    date: date
    sleepQuality: int = Field(..., ge=1, le=5)
    physicalFatigue: int = Field(..., ge=1, le=5)
    workloadManageability: int = Field(..., ge=1, le=5)
    recoverySatisfaction: int = Field(..., ge=1, le=5)
    voluntaryNote: str = Field(default="", max_length=1000)
    urgentSupportRequested: bool = False
    consentVerified: bool = False
    syncStatus: str = Field(default="Synced", max_length=40)


@router.get("/checkins")
def list_checkins(
    request: Request,
    pseudonym_id: str | None = Query(default=None),
    current_user: User = Depends(require_roles("personnel", "welfare_officer", "clinical_professional")),
    db: Session = Depends(get_db),
):
    if current_user.role == "personnel":
        if not current_user.personnel_id:
            return []
        if pseudonym_id:
            target = db.scalar(select(Personnel).where(Personnel.pseudonym_id == pseudonym_id))
            if not target:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Personnel record not found.")
            assert_can_access_personnel(current_user, target, request, db)
        rows = db.scalars(
            select(WellnessCheckIn)
            .where(WellnessCheckIn.personnel_id == current_user.personnel_id)
            .order_by(WellnessCheckIn.checkin_date.desc(), WellnessCheckIn.created_at.desc())
        ).all()
    elif pseudonym_id:
        target = db.scalar(select(Personnel).where(Personnel.pseudonym_id == pseudonym_id))
        if not target:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Personnel record not found.")
        assert_can_access_personnel(current_user, target, request, db)
        rows = db.scalars(
            select(WellnessCheckIn)
            .where(WellnessCheckIn.personnel_id == target.id)
            .order_by(WellnessCheckIn.checkin_date.desc(), WellnessCheckIn.created_at.desc())
        ).all()
    elif current_user.role == "welfare_officer":
        assigned_ids = select(Personnel.id).where(Personnel.assigned_officer_id == current_user.id)
        rows = db.scalars(
            select(WellnessCheckIn)
            .where(WellnessCheckIn.personnel_id.in_(assigned_ids))
            .order_by(WellnessCheckIn.checkin_date.desc(), WellnessCheckIn.created_at.desc())
        ).all()
    else:
        referred_ids = select(ReviewCase.personnel_id).where(
            ReviewCase.clinical_assignee_id == current_user.id,
            ReviewCase.recommended_level >= 3,
        )
        rows = db.scalars(
            select(WellnessCheckIn)
            .where(WellnessCheckIn.personnel_id.in_(referred_ids))
            .order_by(WellnessCheckIn.checkin_date.desc(), WellnessCheckIn.created_at.desc())
        ).all()

    record_audit_event(
        db,
        actor=current_user,
        action="READ_WELLNESS_CHECKINS",
        target_resource=pseudonym_id or "SCOPED_CHECKINS",
        purpose_code="WELFARE_SUPPORT",
        outcome="Authorized",
        client_ip=get_client_ip(request),
    )
    return [serialize_checkin(entry) for entry in rows]


@router.post("/checkins", status_code=status.HTTP_201_CREATED)
def submit_checkin(
    payload: WellnessCheckInPayload,
    request: Request,
    current_user: User = Depends(require_roles("personnel")),
    db: Session = Depends(get_db),
):
    if not current_user.personnel_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No personnel profile linked to this account.",
        )

    # Server-side consent enforcement (never trust client consentVerified alone)
    consent = db.scalar(
        select(ConsentRecord).where(
            ConsentRecord.personnel_id == current_user.personnel_id,
            ConsentRecord.consent_code == "CNS-01",
        )
    )
    if not payload.consentVerified or not consent or not consent.granted:
        record_audit_event(
            db,
            actor=current_user,
            action="CHECKIN_BLOCKED_NO_CONSENT",
            target_resource="CNS-01",
            purpose_code="CONSENT_ENFORCEMENT",
            outcome="Denied (Consent Required)",
            client_ip=get_client_ip(request),
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Active voluntary wellness consent (CNS-01) is required before submitting a check-in.",
        )

    checkin_code = payload.id or f"CHK-{uuid.uuid4().hex[:8].upper()}"
    # True server-side idempotency: same code + same owner returns existing record without duplicating
    existing = db.scalar(select(WellnessCheckIn).where(WellnessCheckIn.checkin_code == checkin_code))
    if existing:
        if existing.personnel_id != current_user.personnel_id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Check-in identifier conflicts with another record.",
            )
        record_audit_event(
            db,
            actor=current_user,
            action="WELLNESS_CHECKIN_IDEMPOTENT_REPLAY",
            target_resource=existing.checkin_code,
            purpose_code="SELF_WELFARE_CONSENTED",
            outcome="Duplicate (Idempotent)",
            client_ip=get_client_ip(request),
        )
        return {
            "ok": True,
            "idempotentReplay": True,
            "checkin": serialize_checkin(existing),
            "safety_pathway_triggered": existing.urgent_support_requested,
        }

    record = WellnessCheckIn(
        id=uuid.uuid4(),
        checkin_code=checkin_code,
        personnel_id=current_user.personnel_id,
        checkin_date=payload.date,
        sleep_quality=payload.sleepQuality,
        physical_fatigue=payload.physicalFatigue,
        workload_manageability=payload.workloadManageability,
        recovery_satisfaction=payload.recoverySatisfaction,
        voluntary_note=payload.voluntaryNote.strip(),
        urgent_support_requested=payload.urgentSupportRequested,
        consent_verified=True,
        sync_status="Synced",
    )
    db.add(record)

    personnel = db.get(Personnel, current_user.personnel_id)
    if personnel:
        personnel.last_check_in_at = payload.date.isoformat()

    if payload.urgentSupportRequested:
        # Deterministic Level 4 safety notification routed directly to assigned officer
        db.add(
            Notification(
                id=uuid.uuid4(),
                notification_code=f"NTF-URG-{uuid.uuid4().hex[:8].upper()}",
                recipient_user_id=personnel.assigned_officer_id if personnel else None,
                visible_to_roles=["welfare_officer", "clinical_professional"],
                title="Deterministic Safety Pathway Activated",
                detail="Explicit urgent support request received; immediate human responder review required.",
                severity="priority",
                target_module="human-review",
                unread=True,
            )
        )

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        existing_after = db.scalar(select(WellnessCheckIn).where(WellnessCheckIn.checkin_code == checkin_code))
        if existing_after and existing_after.personnel_id == current_user.personnel_id:
            return {
                "ok": True,
                "idempotentReplay": True,
                "checkin": serialize_checkin(existing_after),
                "safety_pathway_triggered": existing_after.urgent_support_requested,
            }
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Check-in identifier conflicts with another record.",
        )
    db.refresh(record)

    # Audit log intentionally omits voluntary_note and rating details
    record_audit_event(
        db,
        actor=current_user,
        action="URGENT_SAFETY_PATHWAY_TRIGGERED" if payload.urgentSupportRequested else "VOLUNTARY_WELLNESS_CHECKIN",
        target_resource=record.checkin_code,
        purpose_code="SAFETY_CHARTER_USC01" if payload.urgentSupportRequested else "SELF_WELFARE_CONSENTED",
        outcome="Authorized",
        client_ip=get_client_ip(request),
    )

    return {
        "ok": True,
        "checkin": serialize_checkin(record),
        "safety_pathway_triggered": payload.urgentSupportRequested,
    }
