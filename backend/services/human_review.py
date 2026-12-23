"""Service 8: Human Review Service — validated lifecycle transitions & immutable decision history."""

from __future__ import annotations

import uuid
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from core.security import (
    assert_can_access_case,
    get_client_ip,
    record_audit_event,
    require_roles,
    utcnow,
)
from core.serializers import serialize_case
from db.models import InterventionDecision, ReviewCase, User
from db.session import get_db

router = APIRouter()

ReviewStatusLiteral = Literal[
    "Pending Human Review",
    "Under Review",
    "Accepted",
    "Modified",
    "Rejected",
    "No Intervention Required",
    "Intervention Initiated",
    "Follow-up Due",
    "Follow-up Scheduled",
    "Completed",
    "Closed",
]

ALLOWED_TRANSITIONS: dict[str, frozenset[str]] = {
    "Pending Human Review": frozenset(
        {"Under Review", "Accepted", "Modified", "Rejected", "No Intervention Required"}
    ),
    "Under Review": frozenset({"Accepted", "Modified", "Rejected", "No Intervention Required"}),
    "Accepted": frozenset({"Intervention Initiated", "Follow-up Due", "Follow-up Scheduled", "Completed"}),
    "Modified": frozenset({"Intervention Initiated", "Follow-up Due", "Follow-up Scheduled", "Completed"}),
    "Rejected": frozenset({"Closed"}),
    "No Intervention Required": frozenset({"Closed"}),
    "Intervention Initiated": frozenset({"Follow-up Due", "Follow-up Scheduled", "Completed"}),
    "Follow-up Due": frozenset({"Completed", "Intervention Initiated"}),
    "Follow-up Scheduled": frozenset({"Follow-up Due", "Completed", "Intervention Initiated"}),
    "Completed": frozenset({"Closed"}),
    "Closed": frozenset(),
}


class CaseDecisionPayload(BaseModel):
    status: ReviewStatusLiteral
    decisionReason: str = Field(..., min_length=1, max_length=1000)
    followUpDate: date
    observedOutcome: str | None = Field(default=None, max_length=1000)
    evidenceRef: str | None = Field(default=None, max_length=160)


@router.get("/cases")
def list_cases(
    request: Request,
    current_user: User = Depends(require_roles("welfare_officer", "clinical_professional")),
    db: Session = Depends(get_db),
):
    stmt = select(ReviewCase).options(joinedload(ReviewCase.personnel)).order_by(ReviewCase.updated_at.desc())
    if current_user.role == "welfare_officer":
        stmt = stmt.where(ReviewCase.assigned_officer_id == current_user.id)
    else:
        stmt = stmt.where(
            ReviewCase.clinical_assignee_id == current_user.id,
            ReviewCase.recommended_level >= 3,
        )

    cases = db.scalars(stmt).all()
    record_audit_event(
        db,
        actor=current_user,
        action="READ_REVIEW_CASES",
        target_resource=f"COUNT:{len(cases)}",
        purpose_code="HUMAN_REVIEW_WORKFLOW",
        outcome="Authorized",
        client_ip=get_client_ip(request),
    )
    return [serialize_case(c, current_user.actor_code) for c in cases]


@router.get("/cases/{case_code}")
def get_case(
    case_code: str,
    request: Request,
    current_user: User = Depends(require_roles("welfare_officer", "clinical_professional")),
    db: Session = Depends(get_db),
):
    case = db.scalar(
        select(ReviewCase)
        .options(joinedload(ReviewCase.personnel))
        .where(ReviewCase.case_code == case_code)
    )
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found.")

    assert_can_access_case(current_user, case, request, db)
    record_audit_event(
        db,
        actor=current_user,
        action="READ_REVIEW_CASE",
        target_resource=case.case_code,
        purpose_code="HUMAN_REVIEW_WORKFLOW",
        outcome="Authorized",
        client_ip=get_client_ip(request),
    )
    return serialize_case(case, current_user.actor_code)


@router.get("/cases/{case_code}/decisions")
def list_case_decisions(
    case_code: str,
    request: Request,
    current_user: User = Depends(require_roles("welfare_officer", "clinical_professional")),
    db: Session = Depends(get_db),
):
    case = db.scalar(select(ReviewCase).where(ReviewCase.case_code == case_code))
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found.")
    assert_can_access_case(current_user, case, request, db)

    decisions = db.scalars(
        select(InterventionDecision)
        .where(InterventionDecision.case_id == case.id)
        .order_by(InterventionDecision.created_at.desc())
    ).all()
    users_map = {u.id: u.actor_code for u in db.scalars(select(User)).all()}
    return [
        {
            "id": str(d.id),
            "status": d.status,
            "decisionReason": d.decision_reason,
            "followUpDate": d.follow_up_date.isoformat(),
            "observedOutcome": d.observed_outcome,
            "evidenceRef": d.evidence_ref,
            "decidedBy": users_map.get(d.decided_by_user_id, "UNKNOWN"),
            "createdAt": d.created_at.isoformat(),
        }
        for d in decisions
    ]


@router.post("/cases/{case_code}/decision")
def decide_case(
    case_code: str,
    payload: CaseDecisionPayload,
    request: Request,
    current_user: User = Depends(require_roles("welfare_officer", "clinical_professional")),
    db: Session = Depends(get_db),
):
    reason = payload.decisionReason.strip()
    if payload.status in {"Modified", "Rejected"} and len(reason) < 3:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="A documented decisionReason is required when modifying or rejecting a recommendation.",
        )

    case = db.scalar(
        select(ReviewCase)
        .options(joinedload(ReviewCase.personnel))
        .where(ReviewCase.case_code == case_code)
    )
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found.")

    assert_can_access_case(current_user, case, request, db)

    # Validate backend state machine transition
    allowed_next = ALLOWED_TRANSITIONS.get(case.status, frozenset())
    if payload.status not in allowed_next:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Invalid state transition from '{case.status}' to '{payload.status}'.",
        )

    decision = InterventionDecision(
        id=uuid.uuid4(),
        case_id=case.id,
        decided_by_user_id=current_user.id,
        status=payload.status,
        decision_reason=reason,
        follow_up_date=payload.followUpDate,
        observed_outcome=payload.observedOutcome.strip() if payload.observedOutcome else None,
        evidence_ref=payload.evidenceRef.strip() if payload.evidenceRef else None,
        created_at=utcnow(),
    )
    db.add(decision)

    case.status = payload.status
    case.decision_reason = reason
    case.follow_up_date = payload.followUpDate
    if payload.observedOutcome is not None:
        case.observed_outcome = payload.observedOutcome.strip()
    case.updated_at = utcnow()
    case.personnel.human_review_status = payload.status

    db.commit()
    db.refresh(case)

    record_audit_event(
        db,
        actor=current_user,
        action=f"HUMAN_REVIEW_{payload.status.upper().replace(' ', '_')}",
        target_resource=case.case_code,
        purpose_code="WELFARE_DECISION_LOG",
        outcome="Authorized",
        client_ip=get_client_ip(request),
    )
    return {"ok": True, "case": serialize_case(case, current_user.actor_code)}
