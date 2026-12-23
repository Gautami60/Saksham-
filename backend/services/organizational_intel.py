"""Service 9: Organizational Intelligence Service (aggregate-only, min cohort n >= 15)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from config import get_settings
from core.data_quality import compute_dataset_quality_overview
from core.security import get_client_ip, record_audit_event, require_roles
from db.models import Intervention, Personnel, ReviewCase, User
from db.session import get_db

router = APIRouter()

DEMO_AGGREGATE_COHORTS = [
    {
        "cohortId": "COH-NORTH-B",
        "cohortName": "Sector North — Coy B",
        "sampleSize": 42,
        "nightDutyConcentration": "High",
        "recoveryGapScore": 71,
        "workloadPressure": "Elevated",
        "deploymentIntensity": "High",
        "trainingCycleStrain": "Moderate",
        "interventionAdoptionPct": 78,
    },
    {
        "cohortId": "COH-HA-04",
        "cohortName": "High-Altitude Det-04",
        "sampleSize": 28,
        "nightDutyConcentration": "Elevated",
        "recoveryGapScore": 66,
        "workloadPressure": "Elevated",
        "deploymentIntensity": "High",
        "trainingCycleStrain": "Elevated",
        "interventionAdoptionPct": 84,
    },
    {
        "cohortId": "COH-CENT-A",
        "cohortName": "Sector Central — Coy A",
        "sampleSize": 56,
        "nightDutyConcentration": "Low",
        "recoveryGapScore": 28,
        "workloadPressure": "Nominal",
        "deploymentIntensity": "Low",
        "trainingCycleStrain": "Low",
        "interventionAdoptionPct": 91,
    },
]


@router.get("/psychosocial-heatmap")
def get_cohort_heatmap(
    request: Request,
    current_user: User = Depends(require_roles("commander", "welfare_officer")),
    db: Session = Depends(get_db),
):
    min_size = get_settings().min_cohort_aggregation_size
    results = [c for c in DEMO_AGGREGATE_COHORTS if c["sampleSize"] >= min_size]
    record_audit_event(
        db,
        actor=current_user,
        action="READ_COHORT_HEATMAP",
        target_resource=f"COHORT_AGGREGATE_MIN_{min_size}",
        purpose_code="ORG_RISK_OVERSIGHT",
        outcome="Aggregated Only",
        client_ip=get_client_ip(request),
    )
    return results


@router.get("/dashboard-summary")
def get_dashboard_summary(
    request: Request,
    current_user: User = Depends(require_roles("commander", "welfare_officer", "system_admin")),
    db: Session = Depends(get_db),
):
    """Aggregate-only dashboard metrics — zero individual wellness notes or PII exposed."""
    dq = compute_dataset_quality_overview(db)
    min_size = get_settings().min_cohort_aggregation_size
    personnel_count = db.scalar(select(func.count(Personnel.id))) or 0

    # Pending reviews & interventions are redacted for Commander and System Admin
    pending_reviews: int | None = None
    active_interventions: int | None = None
    if current_user.role == "welfare_officer":
        pending_reviews = db.scalar(
            select(func.count(ReviewCase.id)).where(
                ReviewCase.assigned_officer_id == current_user.id,
                ReviewCase.status.in_(["Pending Human Review", "Under Review"]),
            )
        ) or 0
        active_interventions = db.scalar(
            select(func.count(Intervention.id)).where(
                Intervention.responsible_user_id == current_user.id,
                Intervention.approval_status.in_(["Pending Approval", "Approved", "Active"]),
            )
        ) or 0

    record_audit_event(
        db,
        actor=current_user,
        action="READ_DASHBOARD_SUMMARY",
        target_resource="AGGREGATE_SUMMARY",
        purpose_code="DASHBOARD_OVERVIEW",
        outcome="Aggregated Only" if current_user.role == "commander" else "Authorized",
        client_ip=get_client_ip(request),
    )

    return {
        "calculatedAt": dq["calculatedAt"],
        "isSyntheticExhibitionData": True,
        "minCohortAggregationSize": min_size,
        "personnelCount": personnel_count,
        "pendingHumanReviews": pending_reviews,
        "activeInterventions": active_interventions,
        "dutyRecordCount": dq["datasets"]["dutyRecords"]["recordCount"],
        "dutyCompletenessPct": dq["datasets"]["dutyRecords"]["completenessPct"],
        "dutyFieldState": dq["datasets"]["dutyRecords"]["fieldState"],
        "dutyCoverageEnd": dq["datasets"]["dutyRecords"]["coverageEnd"],
        "cohortsAboveThreshold": len([c for c in DEMO_AGGREGATE_COHORTS if c["sampleSize"] >= min_size]),
    }
