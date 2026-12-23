"""Service 6: Intelligence & Contextual Fusion Service — deterministic, explainable, auditable."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from core.intelligence import compute_contextual_fusion, ensure_review_case_for_fusion
from core.security import assert_can_access_personnel, get_client_ip, record_audit_event, require_roles
from core.serializers import serialize_case
from db.models import Personnel, User
from db.session import get_db

router = APIRouter()

ENGINE_REGISTRY_METADATA = [
    {
        "modelId": "RULE-OP-FATIGUE-01",
        "name": "Deterministic Operational Load & Fatigue Heuristic Engine",
        "version": "v1.0.0-deterministic",
        "maturity": "Prototype Demonstration",
        "calibrationScore": None,
        "subgroupParityDelta": None,
        "driftStatus": "Deterministic Rules",
        "lastValidated": "Rule-based (No ML training)",
        "rollbackVersion": "N/A",
    },
]


@router.get("/fusion/{pseudonym_id}")
def get_contextual_fusion(
    pseudonym_id: str,
    request: Request,
    current_user: User = Depends(require_roles("personnel", "welfare_officer", "clinical_professional")),
    db: Session = Depends(get_db),
):
    person = db.scalar(select(Personnel).where(Personnel.pseudonym_id == pseudonym_id))
    if not person:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Personnel record not found.")

    assert_can_access_personnel(current_user, person, request, db)
    result = compute_contextual_fusion(db, person, persist_provenance=True)

    record_audit_event(
        db,
        actor=current_user,
        action="READ_CONTEXTUAL_FUSION",
        target_resource=person.pseudonym_id,
        purpose_code="WELFARE_EXPLANATION",
        outcome="Authorized",
        client_ip=get_client_ip(request),
    )
    return result


@router.post("/evaluate/{pseudonym_id}")
def evaluate_and_queue_review_case(
    pseudonym_id: str,
    request: Request,
    current_user: User = Depends(require_roles("welfare_officer")),
    db: Session = Depends(get_db),
):
    person = db.scalar(select(Personnel).where(Personnel.pseudonym_id == pseudonym_id))
    if not person:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Personnel record not found.")

    assert_can_access_personnel(current_user, person, request, db)
    fusion = compute_contextual_fusion(db, person, persist_provenance=True)
    case = ensure_review_case_for_fusion(db, person, fusion)

    record_audit_event(
        db,
        actor=current_user,
        action="CONTEXTUAL_EVALUATION_EXECUTED",
        target_resource=person.pseudonym_id,
        purpose_code="HUMAN_REVIEW_WORKFLOW",
        outcome=f"State={fusion['currentState']} CaseCreated={case.case_code if case else 'NONE'}",
        client_ip=get_client_ip(request),
    )
    return {
        "fusion": fusion,
        "reviewCase": serialize_case(case, current_user.actor_code) if case else None,
    }


@router.get("/models")
def list_models(
    request: Request,
    current_user: User = Depends(require_roles("ml_governance", "system_admin")),
    db: Session = Depends(get_db),
):
    record_audit_event(
        db,
        actor=current_user,
        action="READ_MODEL_REGISTRY",
        target_resource="ENGINE_METADATA",
        purpose_code="MODEL_GOVERNANCE",
        outcome="Authorized",
        client_ip=get_client_ip(request),
    )
    return ENGINE_REGISTRY_METADATA
