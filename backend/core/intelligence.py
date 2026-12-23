"""Deterministic Operational Load, Fatigue, Recovery & Contextual Fusion Engine.

All calculations are transparent, rule-based, non-clinical, and fully reproducible
from persisted PostgreSQL records. Missing data is NEVER treated as zero and NEVER
used to infer normality.
"""

from __future__ import annotations

import uuid
from datetime import date, datetime, timedelta, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from core.thresholds import DEFAULT_THRESHOLDS, AnalyticsThresholds
from db.models import (
    ConsentRecord,
    DataProvenance,
    DutyRecord,
    Notification,
    Personnel,
    ReviewCase,
    WellnessCheckIn,
)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _mean(values: list[float]) -> float | None:
    if not values:
        return None
    return round(sum(values) / len(values), 2)


def compute_operational_load(
    db: Session,
    person: Personnel,
    *,
    reference_date: date | None = None,
    thresholds: AnalyticsThresholds = DEFAULT_THRESHOLDS,
) -> dict[str, Any]:
    """Compute operational load indicators & baseline deltas from persisted duty records."""
    ref_date = reference_date or db.scalar(
        select(DutyRecord.duty_date)
        .where(DutyRecord.personnel_id == person.id)
        .order_by(DutyRecord.duty_date.desc())
        .limit(1)
    ) or _utcnow().date()

    recent_start = ref_date - timedelta(days=thresholds.recent_window_days - 1)
    baseline_start = recent_start - timedelta(days=thresholds.baseline_window_days)

    recent_duties = db.scalars(
        select(DutyRecord)
        .where(
            DutyRecord.personnel_id == person.id,
            DutyRecord.duty_date >= recent_start,
            DutyRecord.duty_date <= ref_date,
        )
        .order_by(DutyRecord.duty_date.asc())
    ).all()

    baseline_duties = db.scalars(
        select(DutyRecord)
        .where(
            DutyRecord.personnel_id == person.id,
            DutyRecord.duty_date >= baseline_start,
            DutyRecord.duty_date < recent_start,
        )
        .order_by(DutyRecord.duty_date.asc())
    ).all()

    recent_count = len(recent_duties)
    baseline_count = len(baseline_duties)

    total_duty_hours: float | None = None
    weekly_duty_hours: float | None = None
    night_duty_count: int | None = None
    avg_rest_hours: float | None = None
    high_training_ratio: float | None = None
    field_state = "Missing"

    if recent_count > 0:
        total_duty_hours = round(sum(d.duration_hours for d in recent_duties), 2)
        weekly_duty_hours = round(total_duty_hours * (7.0 / thresholds.recent_window_days), 2)
        night_duty_count = sum(1 for d in recent_duties if d.is_night_duty)
        avg_rest_hours = _mean([d.rest_hours_after for d in recent_duties])
        high_training_ratio = round(
            sum(1 for d in recent_duties if d.training_load_level.lower() == "high") / recent_count, 2
        )
        field_state = "Observed"

    # Baseline comparison requires minimum historical observations
    baseline_weekly_hours: float | None = None
    baseline_avg_rest: float | None = None
    duty_delta_pct: float | None = None
    rest_delta_hrs: float | None = None
    baseline_status = "Insufficient Baseline"

    if baseline_count >= thresholds.min_baseline_duty_records:
        baseline_total_hrs = sum(d.duration_hours for d in baseline_duties)
        baseline_weekly_hours = round(baseline_total_hrs * (7.0 / thresholds.baseline_window_days), 2)
        baseline_avg_rest = _mean([d.rest_hours_after for d in baseline_duties])
        baseline_status = "Available"

        if weekly_duty_hours is not None and baseline_weekly_hours and baseline_weekly_hours > 0:
            duty_delta_pct = round(((weekly_duty_hours - baseline_weekly_hours) / baseline_weekly_hours) * 100.0, 1)
        if avg_rest_hours is not None and baseline_avg_rest is not None:
            rest_delta_hrs = round(avg_rest_hours - baseline_avg_rest, 2)

    return {
        "pseudonymId": person.pseudonym_id,
        "observationWindow": {"start": recent_start.isoformat(), "end": ref_date.isoformat(), "days": thresholds.recent_window_days},
        "baselineWindow": {"start": baseline_start.isoformat(), "end": (recent_start - timedelta(days=1)).isoformat(), "days": thresholds.baseline_window_days},
        "fieldState": field_state,
        "recentRecordCount": recent_count,
        "baselineRecordCount": baseline_count,
        "baselineStatus": baseline_status,
        "totalDutyHours": total_duty_hours,
        "weeklyEquivalentDutyHours": weekly_duty_hours,
        "nightDutyCount": night_duty_count,
        "avgRestHours": avg_rest_hours,
        "highTrainingLoadRatio": high_training_ratio,
        "baselineWeeklyDutyHours": baseline_weekly_hours,
        "baselineAvgRestHours": baseline_avg_rest,
        "dutyHoursDeltaPct": duty_delta_pct,
        "restHoursDelta": rest_delta_hrs,
        "sourceRecordIds": [str(d.id) for d in recent_duties],
        "calculatedAt": _utcnow().isoformat(),
    }


def compute_recovery_trajectory(
    db: Session,
    person: Personnel,
    *,
    thresholds: AnalyticsThresholds = DEFAULT_THRESHOLDS,
) -> dict[str, Any]:
    """Compute sleep/recovery trend from consented voluntary wellness check-ins."""
    consent = db.scalar(
        select(ConsentRecord).where(
            ConsentRecord.personnel_id == person.id,
            ConsentRecord.consent_code == "CNS-01",
        )
    )
    if not consent or not consent.granted:
        return {
            "pseudonymId": person.pseudonym_id,
            "fieldState": "User-declined",
            "trajectory": "Insufficient Data",
            "checkinCount": 0,
            "avgSleepQuality": None,
            "avgPhysicalFatigue": None,
            "avgRecoverySatisfaction": None,
            "sleepDelta": None,
            "recoveryDelta": None,
            "points": [],
            "calculatedAt": _utcnow().isoformat(),
        }

    checkins = db.scalars(
        select(WellnessCheckIn)
        .where(WellnessCheckIn.personnel_id == person.id)
        .order_by(WellnessCheckIn.checkin_date.asc(), WellnessCheckIn.created_at.asc())
    ).all()

    if len(checkins) == 0:
        return {
            "pseudonymId": person.pseudonym_id,
            "fieldState": "Missing",
            "trajectory": "Insufficient Data",
            "checkinCount": 0,
            "avgSleepQuality": None,
            "avgPhysicalFatigue": None,
            "avgRecoverySatisfaction": None,
            "sleepDelta": None,
            "recoveryDelta": None,
            "points": [],
            "calculatedAt": _utcnow().isoformat(),
        }

    avg_sleep = _mean([float(c.sleep_quality) for c in checkins])
    avg_fatigue = _mean([float(c.physical_fatigue) for c in checkins])
    avg_recovery = _mean([float(c.recovery_satisfaction) for c in checkins])

    trajectory = "Insufficient Data"
    sleep_delta: float | None = None
    recovery_delta: float | None = None

    if len(checkins) >= thresholds.min_wellness_checkins_for_trend:
        mid = len(checkins) // 2
        early = checkins[:mid]
        late = checkins[mid:]
        early_sleep = _mean([float(c.sleep_quality) for c in early])
        late_sleep = _mean([float(c.sleep_quality) for c in late])
        early_rec = _mean([float(c.recovery_satisfaction) for c in early])
        late_rec = _mean([float(c.recovery_satisfaction) for c in late])

        if early_sleep is not None and late_sleep is not None:
            sleep_delta = round(late_sleep - early_sleep, 2)
        if early_rec is not None and late_rec is not None:
            recovery_delta = round(late_rec - early_rec, 2)

        composite_delta = ((sleep_delta or 0.0) + (recovery_delta or 0.0)) / 2.0
        if composite_delta >= thresholds.trajectory_delta_threshold:
            trajectory = "Improving"
        elif composite_delta <= -thresholds.trajectory_delta_threshold:
            trajectory = "Deteriorating"
        else:
            trajectory = "Stable"

    return {
        "pseudonymId": person.pseudonym_id,
        "fieldState": "Observed",
        "trajectory": trajectory,
        "checkinCount": len(checkins),
        "avgSleepQuality": avg_sleep,
        "avgPhysicalFatigue": avg_fatigue,
        "avgRecoverySatisfaction": avg_recovery,
        "sleepDelta": sleep_delta,
        "recoveryDelta": recovery_delta,
        "points": [
            {
                "day": c.checkin_date.isoformat(),
                "sleepQuality": c.sleep_quality,
                "physicalFatigue": c.physical_fatigue,
                "recoverySatisfaction": c.recovery_satisfaction,
            }
            for c in checkins
        ],
        "sourceRecordIds": [str(c.id) for c in checkins],
        "calculatedAt": _utcnow().isoformat(),
    }


def compute_contextual_fusion(
    db: Session,
    person: Personnel,
    *,
    persist_provenance: bool = True,
    thresholds: AnalyticsThresholds = DEFAULT_THRESHOLDS,
) -> dict[str, Any]:
    """Combine valid operational + permitted wellness indicators with explicit data quality."""
    op_load = compute_operational_load(db, person, thresholds=thresholds)
    recovery = compute_recovery_trajectory(db, person, thresholds=thresholds)

    contributing: list[str] = []
    missing_info: list[str] = []
    indicator_score = 0

    # Evaluate evidence completeness explicitly (0–100)
    completeness = 0
    if op_load["recentRecordCount"] >= thresholds.min_recent_duty_records:
        completeness += 40
    elif op_load["recentRecordCount"] > 0:
        completeness += 20
        missing_info.append(
            f"Only {op_load['recentRecordCount']} recent duty record(s) (minimum {thresholds.min_recent_duty_records} needed)"
        )
    else:
        missing_info.append("No recent operational duty records available")

    if op_load["baselineStatus"] == "Available":
        completeness += 25
    else:
        missing_info.append(
            f"Insufficient historical duty baseline ({op_load['baselineRecordCount']}/{thresholds.min_baseline_duty_records} records)"
        )

    if recovery["fieldState"] == "Observed":
        completeness += 35 if recovery["checkinCount"] >= thresholds.min_wellness_checkins_for_trend else 20
        if recovery["checkinCount"] < thresholds.min_wellness_checkins_for_trend:
            missing_info.append("Fewer than 2 voluntary wellness check-ins for trend analysis")
    elif recovery["fieldState"] == "User-declined":
        missing_info.append("Voluntary wellness check-ins opted out (consent CNS-01 revoked)")
    else:
        missing_info.append("No voluntary wellness check-ins submitted")

    # Confidence tier driven strictly by evidence completeness
    if completeness >= thresholds.min_completeness_for_high_confidence:
        confidence = "High"
    elif completeness >= thresholds.min_completeness_for_case_creation:
        confidence = "Moderate"
    else:
        confidence = "Limited"

    # Operational fatigue rules (non-clinical)
    if (
        op_load["weeklyEquivalentDutyHours"] is not None
        and op_load["weeklyEquivalentDutyHours"] >= thresholds.elevated_duty_hours_7d
    ):
        contributing.append(
            f"Sustained duty load ({op_load['weeklyEquivalentDutyHours']}h/wk eq vs threshold {thresholds.elevated_duty_hours_7d}h)"
        )
        indicator_score += 2

    if (
        op_load["nightDutyCount"] is not None
        and op_load["nightDutyCount"] >= thresholds.elevated_night_duty_count_14d
    ):
        contributing.append(
            f"Elevated night-duty frequency ({op_load['nightDutyCount']} shifts / {thresholds.recent_window_days}d)"
        )
        indicator_score += 2

    if (
        op_load["avgRestHours"] is not None
        and op_load["avgRestHours"] < thresholds.insufficient_avg_rest_hours
    ):
        contributing.append(
            f"Insufficient recorded rest interval ({op_load['avgRestHours']}h avg vs target ≥ {thresholds.insufficient_avg_rest_hours}h)"
        )
        indicator_score += 2

    if (
        op_load["highTrainingLoadRatio"] is not None
        and op_load["highTrainingLoadRatio"] >= thresholds.high_training_duty_ratio
    ):
        contributing.append(
            f"High training-load share ({int(op_load['highTrainingLoadRatio'] * 100)}% of recent shifts)"
        )
        indicator_score += 1

    if (
        op_load["dutyHoursDeltaPct"] is not None
        and op_load["dutyHoursDeltaPct"] >= thresholds.duty_hours_baseline_delta_pct
    ):
        contributing.append(
            f"Duty hours +{op_load['dutyHoursDeltaPct']}% above personal baseline"
        )
        indicator_score += 1

    # Voluntary wellness rules (only when consented & observed)
    if recovery["fieldState"] == "Observed":
        if (
            recovery["avgPhysicalFatigue"] is not None
            and recovery["avgPhysicalFatigue"] >= thresholds.fatigue_warning_avg
        ):
            contributing.append(
                f"Elevated self-reported physical fatigue ({recovery['avgPhysicalFatigue']}/5 avg)"
            )
            indicator_score += 1
        if (
            recovery["avgSleepQuality"] is not None
            and recovery["avgSleepQuality"] <= thresholds.sleep_quality_warning_avg
        ):
            contributing.append(
                f"Low self-reported sleep restfulness ({recovery['avgSleepQuality']}/5 avg)"
            )
            indicator_score += 1
        if recovery["trajectory"] == "Deteriorating":
            contributing.append("Deteriorating voluntary sleep/recovery trajectory")
            indicator_score += 1

    # Determine state — never infer normality from insufficient data
    if completeness < 40:
        current_state = "Insufficient Data"
        recommended_action = "Collect additional operational duty records before welfare review"
        human_review_required = False
        applicable_policy = "Data Sufficiency Gate DSG-01"
        detected_pattern = "Insufficient evidence for reliable fatigue/recovery interpretation"
    elif indicator_score >= 5:
        current_state = "Priority Review"
        recommended_action = "Authorized Welfare Officer review (consider Level 2 rotation or Level 3 voluntary referral)"
        human_review_required = completeness >= thresholds.min_completeness_for_case_creation
        applicable_policy = "Operational Duty Roster Policy ODR-19 / Clinical Privacy Protocol CPP-02"
        detected_pattern = "Multiple concurrent operational and recovery strain indicators"
    elif indicator_score >= 3:
        current_state = "Elevated"
        recommended_action = "Authorized Welfare Officer review (preventive rest-window check)"
        human_review_required = completeness >= thresholds.min_completeness_for_case_creation
        applicable_policy = "Operational Duty Roster Policy ODR-19"
        detected_pattern = "Sustained workload with reduced recovery opportunity"
    elif indicator_score >= 1:
        current_state = "Watch"
        recommended_action = "Monitor upcoming duty roster and protect rest windows"
        human_review_required = False
        applicable_policy = "Preventive Welfare Standard PWS-11"
        detected_pattern = "Isolated mild workload or recovery signal"
    else:
        current_state = "Baseline"
        recommended_action = "Continue routine self-management"
        human_review_required = False
        applicable_policy = "Welfare Directive WD-04"
        detected_pattern = "Observed indicators within configured non-clinical thresholds"

    input_refs = op_load.get("sourceRecordIds", []) + recovery.get("sourceRecordIds", [])
    calculated_at = _utcnow()

    if persist_provenance:
        db.add(
            DataProvenance(
                id=uuid.uuid4(),
                entity_type="intelligence_snapshot",
                entity_id=person.id,
                field_state="Observed" if completeness >= 40 else "Missing",
                observation_window_days=thresholds.recent_window_days,
                source_record_count=len(input_refs),
                quality_status="Adequate" if completeness >= 60 else "Insufficient",
                confidence=confidence,
                evidence_completeness=completeness,
                input_refs=input_refs[:50],
                calculated_at=calculated_at,
            )
        )
        db.commit()

    return {
        "pseudonymId": person.pseudonym_id,
        "currentState": current_state,
        "trajectory": recovery["trajectory"],
        "confidence": confidence,
        "evidenceCompleteness": completeness,
        "detectedPattern": detected_pattern,
        "contributingIndicators": contributing,
        "missingInformation": missing_info,
        "observationWindow": op_load["observationWindow"],
        "baselineComparison": {
            "status": op_load["baselineStatus"],
            "weeklyDutyDeltaPct": op_load["dutyHoursDeltaPct"],
            "avgRestDeltaHrs": op_load["restHoursDelta"],
        },
        "applicablePolicy": applicable_policy,
        "recommendedNextStep": recommended_action,
        "humanReviewRequired": human_review_required,
        "sourceRecordCount": len(input_refs),
        "inputRefs": input_refs[:50],
        "calculatedAt": calculated_at.isoformat(),
        "isDecisionSupportOnly": True,
        "disclaimer": "Deterministic non-clinical decision support. A recommendation is not an intervention; authorized human review is required.",
    }


def ensure_review_case_for_fusion(
    db: Session,
    person: Personnel,
    fusion: dict[str, Any],
) -> ReviewCase | None:
    """Create a pending ReviewCase when review conditions are met & evidence is sufficient.

    Never creates duplicate open cases for the same person and never creates cases from
    low-completeness / insufficient data.
    """
    if not fusion.get("humanReviewRequired"):
        return None
    if fusion.get("evidenceCompleteness", 0) < DEFAULT_THRESHOLDS.min_completeness_for_case_creation:
        return None
    if not person.assigned_officer_id:
        return None

    existing_open = db.scalar(
        select(ReviewCase).where(
            ReviewCase.personnel_id == person.id,
            ReviewCase.status == "Pending Human Review",
        )
    )
    if existing_open:
        return existing_open

    recommended_level = 3 if fusion["currentState"] == "Priority Review" else 2
    title = (
        "Confidential Occupational / Clinical Welfare Consultation"
        if recommended_level == 3
        else "Temporary Night-Duty Rotation Cap & Leave Decompression"
    )
    case = ReviewCase(
        id=uuid.uuid4(),
        case_code=f"REV-{uuid.uuid4().hex[:8].upper()}",
        personnel_id=person.id,
        assigned_officer_id=person.assigned_officer_id,
        clinical_assignee_id=None,
        unit_cohort=person.unit_cohort,
        detected_pattern=fusion["detectedPattern"],
        evidence_sources=[
            {
                "source": "Persisted Operational Duty Records",
                "freshness": "Calculated now",
                "completeness": fusion["evidenceCompleteness"],
            }
        ],
        missing_information=fusion["missingInformation"],
        applicable_policy=fusion["applicablePolicy"],
        recommended_level=recommended_level,
        recommended_intervention_title=title,
        authorized_decision_owner="Welfare Officer",
        status="Pending Human Review",
        evidence_completeness=fusion["evidenceCompleteness"],
        follow_up_date=_utcnow().date() + timedelta(days=7),
        review_notes="Auto-queued by deterministic contextual intelligence engine for authorized human review.",
    )
    db.add(case)
    db.add(
        Notification(
            id=uuid.uuid4(),
            notification_code=f"NTF-REV-{uuid.uuid4().hex[:8].upper()}",
            recipient_user_id=person.assigned_officer_id,
            visible_to_roles=["welfare_officer"],
            title=f"Human Review Required: {person.pseudonym_id}",
            detail=f"{fusion['currentState']} state detected ({fusion['evidenceCompleteness']}% evidence completeness).",
            severity="priority" if recommended_level == 3 else "warning",
            target_module="human-review",
            unread=True,
        )
    )
    db.commit()
    db.refresh(case)
    return case
