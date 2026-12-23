"""Service 7: Intervention Management & Closed-Loop Outcome Measurement."""

from __future__ import annotations

import uuid
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from core.intelligence import compute_operational_load, compute_recovery_trajectory
from core.security import assert_can_access_case, get_client_ip, record_audit_event, require_roles, utcnow
from db.models import Intervention, OutcomeMeasurement, Personnel, ReviewCase, User
from db.session import get_db

router = APIRouter()

LEVELS = [
    {"level": 0, "name": "Self-Management", "owner": "Personnel (Self-Directed)"},
    {"level": 1, "name": "Preventive Welfare", "owner": "Unit Welfare Officer"},
    {"level": 2, "name": "Organizational Adjustment", "owner": "Welfare Officer + Duty Roster Authority"},
    {"level": 3, "name": "Professional Support", "owner": "Occupational / Clinical Professional"},
    {"level": 4, "name": "Safety Pathway", "owner": "Senior Welfare Officer & Clinical On-Call"},
]

CategoryLiteral = Literal[
    "Duty and Workload Adjustment",
    "Rest and Recovery Opportunity",
    "Training Workload Review",
    "Welfare Officer Follow-up",
    "Voluntary Support Referral",
    "Authorized Professional Referral",
]

OutcomeLiteral = Literal[
    "Improved",
    "No Significant Change",
    "Deteriorated",
    "Inconclusive",
    "Not Measured",
]


class CreateInterventionPayload(BaseModel):
    caseCode: str = Field(..., min_length=3, max_length=40)
    category: CategoryLiteral
    title: str = Field(..., min_length=3, max_length=200)
    description: str = Field(..., min_length=3, max_length=1000)
    reasonForRecommendation: str = Field(..., min_length=3, max_length=1000)
    targetFollowUpDate: date
    supportingEvidence: list[str] = Field(default_factory=list)
    notes: str = Field(default="", max_length=1000)


class OutcomeMeasurementPayload(BaseModel):
    outcomeClassification: OutcomeLiteral
    reviewerAssessment: str = Field(..., min_length=3, max_length=1000)
    actualCompletionDate: date | None = None
    notes: str | None = Field(default=None, max_length=1000)


def _serialize_intervention(item: Intervention, case_code: str, actor_code: str | None) -> dict:
    return {
        "interventionCode": item.intervention_code,
        "caseCode": case_code,
        "category": item.category,
        "title": item.title,
        "description": item.description,
        "reasonForRecommendation": item.reason_for_recommendation,
        "approvalStatus": item.approval_status,
        "approvedBy": actor_code,
        "startDate": item.start_date.isoformat() if item.start_date else None,
        "targetFollowUpDate": item.target_follow_up_date.isoformat(),
        "actualCompletionDate": item.actual_completion_date.isoformat() if item.actual_completion_date else None,
        "outcomeStatus": item.outcome_status,
        "notes": item.notes,
        "supportingEvidence": item.supporting_evidence,
        "updatedAt": item.updated_at.isoformat(),
    }


@router.get("/levels")
def list_intervention_levels(
    current_user: User = Depends(
        require_roles("personnel", "welfare_officer", "clinical_professional", "commander")
    ),
):
    return {"levels": LEVELS}


@router.get("")
def list_interventions(
    current_user: User = Depends(require_roles("welfare_officer", "clinical_professional")),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(Intervention)
        .where(Intervention.responsible_user_id == current_user.id)
        .order_by(Intervention.updated_at.desc())
    ).all()
    cases_map = {c.id: c.case_code for c in db.scalars(select(ReviewCase)).all()}
    users_map = {u.id: u.actor_code for u in db.scalars(select(User)).all()}
    return [
        _serialize_intervention(
            r,
            cases_map.get(r.case_id, "UNKNOWN"),
            users_map.get(r.approved_by_user_id) if r.approved_by_user_id else None,
        )
        for r in rows
    ]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_intervention(
    payload: CreateInterventionPayload,
    request: Request,
    current_user: User = Depends(require_roles("welfare_officer", "clinical_professional")),
    db: Session = Depends(get_db),
):
    case = db.scalar(
        select(ReviewCase).options(joinedload(ReviewCase.personnel)).where(ReviewCase.case_code == payload.caseCode)
    )
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review case not found.")

    assert_can_access_case(current_user, case, request, db)

    duplicate = db.scalar(
        select(Intervention.id).where(
            Intervention.case_id == case.id,
            Intervention.category == payload.category,
        )
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"An intervention in category '{payload.category}' already exists for case {case.case_code}.",
        )

    item = Intervention(
        id=uuid.uuid4(),
        intervention_code=f"INT-{uuid.uuid4().hex[:8].upper()}",
        case_id=case.id,
        personnel_id=case.personnel_id,
        category=payload.category,
        title=payload.title.strip(),
        description=payload.description.strip(),
        reason_for_recommendation=payload.reasonForRecommendation.strip(),
        approved_by_user_id=None,  # Mandatory separate human approval
        responsible_user_id=current_user.id,
        approval_status="Pending Approval",
        target_follow_up_date=payload.targetFollowUpDate,
        outcome_status="Not Measured",
        notes=payload.notes.strip(),
        supporting_evidence=payload.supportingEvidence,
    )
    db.add(item)
    db.commit()
    db.refresh(item)

    record_audit_event(
        db,
        actor=current_user,
        action="INTERVENTION_PROPOSED",
        target_resource=item.intervention_code,
        purpose_code="INTERVENTION_MANAGEMENT",
        outcome="Pending Human Approval",
        client_ip=get_client_ip(request),
    )
    return _serialize_intervention(item, case.case_code, None)


@router.post("/{intervention_code}/approve")
def approve_and_initiate_intervention(
    intervention_code: str,
    request: Request,
    current_user: User = Depends(require_roles("welfare_officer", "clinical_professional")),
    db: Session = Depends(get_db),
):
    item = db.scalar(select(Intervention).where(Intervention.intervention_code == intervention_code))
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Intervention not found.")

    case = db.get(ReviewCase, item.case_id)
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Related case not found.")

    assert_can_access_case(current_user, case, request, db)

    if item.approval_status != "Pending Approval":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Intervention cannot be approved from status '{item.approval_status}'.",
        )

    item.approval_status = "Active"
    item.approved_by_user_id = current_user.id
    item.start_date = utcnow().date()
    item.updated_at = utcnow()
    case.status = "Intervention Initiated"
    case.updated_at = utcnow()
    db.commit()
    db.refresh(item)

    record_audit_event(
        db,
        actor=current_user,
        action="INTERVENTION_APPROVED_AND_INITIATED",
        target_resource=item.intervention_code,
        purpose_code="INTERVENTION_MANAGEMENT",
        outcome="Authorized",
        client_ip=get_client_ip(request),
    )
    return _serialize_intervention(item, case.case_code, current_user.actor_code)


@router.post("/{intervention_code}/measure-outcome")
def measure_intervention_outcome(
    intervention_code: str,
    payload: OutcomeMeasurementPayload,
    request: Request,
    current_user: User = Depends(require_roles("welfare_officer", "clinical_professional")),
    db: Session = Depends(get_db),
):
    item = db.scalar(select(Intervention).where(Intervention.intervention_code == intervention_code))
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Intervention not found.")

    case = db.get(ReviewCase, item.case_id)
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Related case not found.")

    assert_can_access_case(current_user, case, request, db)

    person = db.get(Personnel, item.personnel_id)
    if not person:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Personnel record not found.")

    # Capture real persisted operational + consent-gated wellness snapshots
    op_post = compute_operational_load(db, person)
    wellness_post = compute_recovery_trajectory(db, person)

    measurement = OutcomeMeasurement(
        id=uuid.uuid4(),
        measurement_code=f"OUT-{uuid.uuid4().hex[:8].upper()}",
        intervention_id=item.id,
        case_id=case.id,
        measured_by_user_id=current_user.id,
        pre_operational_snapshot={"baselineWeeklyDutyHours": op_post["baselineWeeklyDutyHours"], "baselineAvgRestHours": op_post["baselineAvgRestHours"]},
        post_operational_snapshot={"weeklyEquivalentDutyHours": op_post["weeklyEquivalentDutyHours"], "avgRestHours": op_post["avgRestHours"], "nightDutyCount": op_post["nightDutyCount"]},
        pre_wellness_snapshot={"fieldState": wellness_post["fieldState"]} if wellness_post["fieldState"] != "Observed" else {"avgSleepQuality": wellness_post["avgSleepQuality"], "avgRecoverySatisfaction": wellness_post["avgRecoverySatisfaction"]},
        post_wellness_snapshot={"fieldState": wellness_post["fieldState"], "trajectory": wellness_post["trajectory"]},
        outcome_classification=payload.outcomeClassification,
        reviewer_assessment=payload.reviewerAssessment.strip(),
        causal_caveat="Observed before/after change only; does not establish causal effectiveness of the intervention.",
    )
    db.add(measurement)

    item.outcome_status = payload.outcomeClassification
    if payload.actualCompletionDate:
        item.actual_completion_date = payload.actualCompletionDate
        item.approval_status = "Completed"
        case.status = "Completed"
    if payload.notes:
        item.notes = payload.notes.strip()
    case.observed_outcome = payload.outcomeClassification
    item.updated_at = utcnow()
    case.updated_at = utcnow()
    db.commit()
    db.refresh(measurement)

    record_audit_event(
        db,
        actor=current_user,
        action="INTERVENTION_OUTCOME_MEASURED",
        target_resource=measurement.measurement_code,
        purpose_code="OUTCOME_MEASUREMENT",
        outcome=payload.outcomeClassification,
        client_ip=get_client_ip(request),
    )
    return {
        "measurementCode": measurement.measurement_code,
        "interventionCode": item.intervention_code,
        "outcomeClassification": measurement.outcome_classification,
        "reviewerAssessment": measurement.reviewer_assessment,
        "preOperationalSnapshot": measurement.pre_operational_snapshot,
        "postOperationalSnapshot": measurement.post_operational_snapshot,
        "preWellnessSnapshot": measurement.pre_wellness_snapshot,
        "postWellnessSnapshot": measurement.post_wellness_snapshot,
        "causalCaveat": measurement.causal_caveat,
        "measuredAt": measurement.measured_at.isoformat(),
    }


@router.get("/{intervention_code}/outcomes")
def list_intervention_outcomes(
    intervention_code: str,
    request: Request,
    current_user: User = Depends(require_roles("welfare_officer", "clinical_professional")),
    db: Session = Depends(get_db),
):
    item = db.scalar(select(Intervention).where(Intervention.intervention_code == intervention_code))
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Intervention not found.")
    case = db.get(ReviewCase, item.case_id)
    if case:
        assert_can_access_case(current_user, case, request, db)

    rows = db.scalars(
        select(OutcomeMeasurement)
        .where(OutcomeMeasurement.intervention_id == item.id)
        .order_by(OutcomeMeasurement.measured_at.desc())
    ).all()
    return [
        {
            "measurementCode": m.measurement_code,
            "outcomeClassification": m.outcome_classification,
            "reviewerAssessment": m.reviewer_assessment,
            "preOperationalSnapshot": m.pre_operational_snapshot,
            "postOperationalSnapshot": m.post_operational_snapshot,
            "causalCaveat": m.causal_caveat,
            "measuredAt": m.measured_at.isoformat(),
        }
        for m in rows
    ]
