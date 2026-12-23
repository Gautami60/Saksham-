"""Serializers mapping SQLAlchemy domain models to SAKSHAM API contracts."""

from __future__ import annotations

from db.models import (
    AuditEvent,
    ConsentRecord,
    Notification,
    Personnel,
    ReviewCase,
    User,
    WellnessCheckIn,
)

SYNTHETIC_DISCLAIMER = (
    "Synthetic demonstration data — decision-support construct only, not a clinical or psychiatric diagnosis."
)


def serialize_user(user: User) -> dict:
    return {
        "id": str(user.id),
        "username": user.username,
        "role": user.role,
        "actorCode": user.actor_code,
        "displayName": user.display_name,
        "unitCohort": user.unit_cohort,
        "personnelId": str(user.personnel_id) if user.personnel_id else None,
        "isActive": user.is_active,
    }


def serialize_welfare_output(p: Personnel) -> dict:
    return {
        "currentState": p.current_state,
        "trajectory": p.trajectory,
        "confidence": p.confidence,
        "evidenceCompleteness": p.evidence_completeness,
        "contributingIndicators": p.contributing_indicators,
        "recommendedNextStep": p.recommended_next_step,
        "humanReviewStatus": p.human_review_status,
        "isSynthetic": True,
        "disclaimer": SYNTHETIC_DISCLAIMER,
    }


def serialize_personnel(p: Personnel, consent_active: bool = True) -> dict:
    return {
        "pseudonymId": p.pseudonym_id,
        "displayCode": p.display_code,
        "unitCohort": p.unit_cohort,
        "roleCategory": p.role_category,
        "serviceBand": p.service_band,
        "dutyDuration7dHours": p.duty_duration_7d_hours,
        "nightDutyCount14d": p.night_duty_count_14d,
        "consecutiveDutyDays": p.consecutive_duty_days,
        "deploymentCategory": p.deployment_category,
        "deploymentDays": p.deployment_days,
        "trainingLoadLevel": p.training_load_level,
        "restHoursAvg7d": p.rest_hours_avg_7d,
        "recoveryDebtIndex": p.recovery_debt_index,
        "welfareOutput": serialize_welfare_output(p),
        "baselineConfidence": p.baseline_confidence,
        "dataSufficiencyPct": p.data_sufficiency_pct,
        "consentActive": consent_active,
        "wearableLinked": p.wearable_linked,
        "lastCheckInAt": p.last_check_in_at or "No check-in recorded",
    }


def serialize_case(c: ReviewCase, assigned_actor_code: str = "ASSIGNED") -> dict:
    return {
        "caseId": c.case_code,
        "pseudonymId": c.personnel.pseudonym_id,
        "unitCohort": c.unit_cohort,
        "detectedPattern": c.detected_pattern,
        "welfareOutput": serialize_welfare_output(c.personnel),
        "evidenceSources": c.evidence_sources,
        "missingInformation": c.missing_information,
        "applicablePolicy": c.applicable_policy,
        "recommendedLevel": c.recommended_level,
        "recommendedInterventionTitle": c.recommended_intervention_title,
        "authorizedDecisionOwner": c.authorized_decision_owner,
        "assignedTo": assigned_actor_code,
        "status": c.status,
        "followUpDate": c.follow_up_date.isoformat(),
        "reviewNotes": c.review_notes,
        "decisionReason": c.decision_reason,
        "observedOutcome": c.observed_outcome,
        "updatedAt": c.updated_at.isoformat(),
    }


def serialize_checkin(entry: WellnessCheckIn) -> dict:
    return {
        "id": entry.checkin_code,
        "date": entry.checkin_date.isoformat(),
        "sleepQuality": entry.sleep_quality,
        "physicalFatigue": entry.physical_fatigue,
        "workloadManageability": entry.workload_manageability,
        "recoverySatisfaction": entry.recovery_satisfaction,
        "voluntaryNote": entry.voluntary_note,
        "urgentSupportRequested": entry.urgent_support_requested,
        "consentVerified": entry.consent_verified,
        "syncStatus": entry.sync_status,
    }


def serialize_consent(c: ConsentRecord) -> dict:
    return {
        "id": c.consent_code,
        "category": c.category,
        "purpose": c.purpose,
        "voluntary": c.voluntary,
        "granted": c.granted,
        "retentionWindow": c.retention_window,
        "lastUpdated": c.updated_at.date().isoformat(),
        "accessibleBy": c.accessible_by,
    }


def serialize_audit_event(e: AuditEvent) -> dict:
    return {
        "id": e.event_code,
        "timestamp": e.created_at.strftime("%Y-%m-%d %H:%M:%S UTC"),
        "actorRole": e.actor_role,
        "actorId": e.actor_code,
        "action": e.action,
        "targetResource": e.target_resource,
        "purposeCode": e.purpose_code,
        "outcome": e.outcome,
        "ipSegment": e.client_ip or "unknown",
    }


def serialize_notification(n: Notification) -> dict:
    return {
        "id": n.notification_code,
        "title": n.title,
        "detail": n.detail,
        "severity": n.severity,
        "timestamp": n.created_at.strftime("%Y-%m-%d %H:%M UTC"),
        "targetModule": n.target_module,
        "unread": n.unread,
        "visibleTo": n.visible_to_roles,
    }
