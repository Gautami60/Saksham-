"""Domain-segregated synthetic data stores and ABAC policy helpers for SAKSHAM."""

from datetime import datetime, timezone
from typing import Any, Dict, List

SYNTHETIC_DISCLAIMER = (
    "Synthetic demonstration data — decision-support construct only, not a clinical or psychiatric diagnosis."
)

# 1. Segregated Identity & Access Store
IDENTITY_ROLES: Dict[str, Dict[str, Any]] = {
    "welfare_officer": {
        "label": "Welfare Officer",
        "actor_code": "WO-ALPHA-04",
        "scope": "unit_welfare_review",
        "can_read_individual_welfare": True,
    },
    "personnel": {
        "label": "Uniformed Personnel",
        "actor_code": "IND-8841-K",
        "scope": "self_only",
        "can_read_individual_welfare": True,
    },
    "commander": {
        "label": "Commander / Leadership",
        "actor_code": "CMD-SECTOR-02",
        "scope": "aggregate_cohort_only",
        "can_read_individual_welfare": False,
    },
    "clinical_professional": {
        "label": "Occupational / Clinical Pro",
        "actor_code": "OCC-CLIN-11",
        "scope": "authorized_referrals",
        "can_read_individual_welfare": True,
    },
    "system_admin": {
        "label": "System Administrator",
        "actor_code": "SYS-OPS-01",
        "scope": "infrastructure_audit",
        "can_read_individual_welfare": False,
    },
    "ml_governance": {
        "label": "ML / Data Governance",
        "actor_code": "GOV-ML-03",
        "scope": "model_governance",
        "can_read_individual_welfare": False,
    },
}

# 2. Personnel & Operational Store (pseudonymized)
PERSONNEL_STORE: List[Dict[str, Any]] = [
    {
        "pseudonymId": "PSK-7402-ALPHA",
        "displayCode": "IND-7402",
        "unitCohort": "Sector North — Coy B",
        "roleCategory": "Perimeter & Night Watch",
        "serviceBand": "6–10 Years",
        "dutyDuration7dHours": 64.5,
        "nightDutyCount14d": 8,
        "consecutiveDutyDays": 11,
        "deploymentCategory": "Field Rotation",
        "deploymentDays": 84,
        "trainingLoadLevel": "Moderate",
        "restHoursAvg7d": 5.2,
        "recoveryDebtIndex": 68,
        "baselineConfidence": "Moderate",
        "dataSufficiencyPct": 82,
        "consentActive": True,
        "wearableLinked": False,
        "lastCheckInAt": "2026-11-26T21:15:00Z",
        "welfareOutput": {
            "currentState": "Elevated",
            "trajectory": "Deteriorating",
            "confidence": "Moderate",
            "evidenceCompleteness": 78,
            "contributingIndicators": [
                "Increased night-duty exposure (8 shifts / 14d)",
                "Reduced recovery opportunity (5.2h avg rest window)",
                "11 consecutive duty days without rotation break",
            ],
            "recommendedNextStep": "Authorized welfare review",
            "humanReviewStatus": "Pending Human Review",
            "isSynthetic": True,
            "disclaimer": SYNTHETIC_DISCLAIMER,
        },
    },
    {
        "pseudonymId": "PSK-3190-BRAVO",
        "displayCode": "IND-3190",
        "unitCohort": "High-Altitude Det-04",
        "roleCategory": "Logistics & Convoy Escort",
        "serviceBand": "3–5 Years",
        "dutyDuration7dHours": 58.0,
        "nightDutyCount14d": 5,
        "consecutiveDutyDays": 9,
        "deploymentCategory": "High-Altitude",
        "deploymentDays": 112,
        "trainingLoadLevel": "High",
        "restHoursAvg7d": 5.8,
        "recoveryDebtIndex": 61,
        "baselineConfidence": "High",
        "dataSufficiencyPct": 91,
        "consentActive": True,
        "wearableLinked": True,
        "lastCheckInAt": "2026-11-27T06:40:00Z",
        "welfareOutput": {
            "currentState": "Priority Review",
            "trajectory": "Deteriorating",
            "confidence": "High",
            "evidenceCompleteness": 89,
            "contributingIndicators": [
                "Extended high-altitude deployment (112 days)",
                "High training load combined with convoy duty hours",
                "Self-reported sleep disruption across 3 check-ins",
            ],
            "recommendedNextStep": "Welfare Officer review + Level 2 rotation assessment",
            "humanReviewStatus": "Pending Human Review",
            "isSynthetic": True,
            "disclaimer": SYNTHETIC_DISCLAIMER,
        },
    },
    {
        "pseudonymId": "PSK-8841-CHARLIE",
        "displayCode": "IND-8841",
        "unitCohort": "Sector Central — Coy A",
        "roleCategory": "Communications & Signal Ops",
        "serviceBand": "6–10 Years",
        "dutyDuration7dHours": 47.0,
        "nightDutyCount14d": 3,
        "consecutiveDutyDays": 5,
        "deploymentCategory": "Static",
        "deploymentDays": 38,
        "trainingLoadLevel": "Low",
        "restHoursAvg7d": 6.9,
        "recoveryDebtIndex": 31,
        "baselineConfidence": "High",
        "dataSufficiencyPct": 94,
        "consentActive": True,
        "wearableLinked": False,
        "lastCheckInAt": "2026-11-27T07:05:00Z",
        "welfareOutput": {
            "currentState": "Baseline",
            "trajectory": "Stable",
            "confidence": "High",
            "evidenceCompleteness": 94,
            "contributingIndicators": [
                "Duty hours within personal 90-day baseline band",
                "Consistent rest windows and scheduled leave cycle",
            ],
            "recommendedNextStep": "Continue routine self-management",
            "humanReviewStatus": "No Intervention Required",
            "isSynthetic": True,
            "disclaimer": SYNTHETIC_DISCLAIMER,
        },
    },
]

OPERATIONAL_LOAD_TREND: List[Dict[str, Any]] = [
    {"period": "W-08", "dayDutyHrs": 38, "nightDutyHrs": 10, "restOpportunityHrs": 49, "consecutivePeakDays": 5, "trainingLoadIndex": 42},
    {"period": "W-07", "dayDutyHrs": 40, "nightDutyHrs": 12, "restOpportunityHrs": 46, "consecutivePeakDays": 6, "trainingLoadIndex": 48},
    {"period": "W-06", "dayDutyHrs": 41, "nightDutyHrs": 14, "restOpportunityHrs": 44, "consecutivePeakDays": 7, "trainingLoadIndex": 55},
    {"period": "W-05", "dayDutyHrs": 42, "nightDutyHrs": 15, "restOpportunityHrs": 41, "consecutivePeakDays": 8, "trainingLoadIndex": 60},
    {"period": "W-04", "dayDutyHrs": 44, "nightDutyHrs": 17, "restOpportunityHrs": 38, "consecutivePeakDays": 9, "trainingLoadIndex": 66},
    {"period": "W-03", "dayDutyHrs": 43, "nightDutyHrs": 16, "restOpportunityHrs": 39, "consecutivePeakDays": 9, "trainingLoadIndex": 62},
    {"period": "W-02", "dayDutyHrs": 41, "nightDutyHrs": 14, "restOpportunityHrs": 42, "consecutivePeakDays": 7, "trainingLoadIndex": 54},
    {"period": "W-01", "dayDutyHrs": 39, "nightDutyHrs": 12, "restOpportunityHrs": 45, "consecutivePeakDays": 6, "trainingLoadIndex": 49},
]

DATA_SOURCES_STORE: List[Dict[str, Any]] = [
    {
        "id": "SRC-HRMS-01",
        "name": "Core HRMS Posting & Unit Registry",
        "category": "HRMS",
        "connectionStatus": "Connected",
        "lastSync": "12 mins ago",
        "completenessPct": 98.4,
        "freshnessMinutes": 12,
        "schemaValid": True,
        "recordsProcessed24h": 4820,
        "failedJobs24h": 0,
    },
    {
        "id": "SRC-DUTY-02",
        "name": "Duty Roster & Night Watch Scheduler",
        "category": "Duty & Deployment",
        "connectionStatus": "Connected",
        "lastSync": "18 mins ago",
        "completenessPct": 95.1,
        "freshnessMinutes": 18,
        "schemaValid": True,
        "recordsProcessed24h": 3190,
        "failedJobs24h": 0,
    },
    {
        "id": "SRC-LEAVE-03",
        "name": "Leave, Training & Recovery Ledger",
        "category": "Leave & Training",
        "connectionStatus": "Degraded",
        "lastSync": "3h 10m ago",
        "completenessPct": 84.6,
        "freshnessMinutes": 190,
        "schemaValid": True,
        "recordsProcessed24h": 1120,
        "failedJobs24h": 2,
    },
    {
        "id": "SRC-WELL-04",
        "name": "Voluntary Mobile Wellness Check-Ins",
        "category": "Voluntary Wellness",
        "connectionStatus": "Connected",
        "lastSync": "6 mins ago",
        "completenessPct": 79.2,
        "freshnessMinutes": 6,
        "schemaValid": True,
        "recordsProcessed24h": 845,
        "failedJobs24h": 0,
    },
    {
        "id": "SRC-WEAR-05",
        "name": "Optional Physiological Device Adapter (P1)",
        "category": "Optional P1 Device",
        "connectionStatus": "Optional / Disconnected",
        "lastSync": "45 mins ago (Opt-in subset only)",
        "completenessPct": 31.0,
        "freshnessMinutes": 45,
        "schemaValid": True,
        "recordsProcessed24h": 214,
        "failedJobs24h": 0,
    },
]

# 3. Segregated Wellness Store
WELLNESS_STORE: List[Dict[str, Any]] = [
    {
        "id": "CHK-904",
        "date": "2026-11-27",
        "sleepQuality": 4,
        "physicalFatigue": 2,
        "workloadManageability": 4,
        "recoverySatisfaction": 4,
        "voluntaryNote": "Rested well after normal daytime communications shift.",
        "urgentSupportRequested": False,
        "consentVerified": True,
        "syncStatus": "Synced",
    },
    {
        "id": "CHK-892",
        "date": "2026-11-24",
        "sleepQuality": 3,
        "physicalFatigue": 3,
        "workloadManageability": 3,
        "recoverySatisfaction": 3,
        "voluntaryNote": "Minor fatigue after maintenance drill.",
        "urgentSupportRequested": False,
        "consentVerified": True,
        "syncStatus": "Synced",
    },
]

# 4. Analytics Store
RECOVERY_TRAJECTORY_STORE: List[Dict[str, Any]] = [
    {"day": "D-21", "recoveryDebtIndex": 29, "restHours": 7.1, "baselineBand": 32},
    {"day": "D-18", "recoveryDebtIndex": 35, "restHours": 6.7, "baselineBand": 32},
    {"day": "D-15", "recoveryDebtIndex": 44, "restHours": 6.1, "baselineBand": 32},
    {"day": "D-12", "recoveryDebtIndex": 53, "restHours": 5.6, "baselineBand": 32},
    {"day": "D-09", "recoveryDebtIndex": 64, "restHours": 5.1, "baselineBand": 32, "interventionMarker": "Night-shift cap flagged"},
    {"day": "D-06", "recoveryDebtIndex": 68, "restHours": 5.2, "baselineBand": 32},
    {"day": "D-03", "recoveryDebtIndex": 59, "restHours": 5.9, "baselineBand": 32, "interventionMarker": "48h recovery rotation"},
    {"day": "Today", "recoveryDebtIndex": 51, "restHours": 6.4, "baselineBand": 32},
]

COHORT_HEATMAP_STORE: List[Dict[str, Any]] = [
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

# 5. Human Review Store
HUMAN_REVIEW_STORE: List[Dict[str, Any]] = [
    {
        "caseId": "REV-2026-0418",
        "pseudonymId": "PSK-7402-ALPHA",
        "unitCohort": "Sector North — Coy B",
        "detectedPattern": "Sustained night-duty clustering with shrinking inter-shift recovery window",
        "welfareOutput": PERSONNEL_STORE[0]["welfareOutput"],
        "evidenceSources": [
            {"source": "Duty Roster & Watch Feed", "freshness": "14m ago", "completeness": 96},
            {"source": "Leave & Recovery Ledger", "freshness": "2h ago", "completeness": 88},
            {"source": "Voluntary Wellness Check-In", "freshness": "15h ago", "completeness": 64},
        ],
        "missingInformation": ["Optional wearable sleep window not enrolled (non-blocking)"],
        "applicablePolicy": "Operational Duty Roster Policy ODR-19",
        "recommendedLevel": 2,
        "recommendedInterventionTitle": "Temporary Night-Duty Rotation Cap & Leave Decompression",
        "authorizedDecisionOwner": "Welfare Officer",
        "assignedTo": "WO-ALPHA-04",
        "status": "Pending Human Review",
        "followUpDate": "2026-12-03",
        "reviewNotes": "Awaiting Welfare Officer verification of upcoming 72h perimeter watch roster.",
        "updatedAt": "2026-11-27T07:10:00Z",
    },
    {
        "caseId": "REV-2026-0415",
        "pseudonymId": "PSK-3190-BRAVO",
        "unitCohort": "High-Altitude Det-04",
        "detectedPattern": "Extended high-altitude deployment fatigue paired with high training cadence",
        "welfareOutput": PERSONNEL_STORE[1]["welfareOutput"],
        "evidenceSources": [
            {"source": "Deployment & Altitude Log", "freshness": "30m ago", "completeness": 95},
            {"source": "Voluntary Wellness Check-In", "freshness": "6h ago", "completeness": 90},
            {"source": "Optional P1 Physiological Band", "freshness": "45m ago", "completeness": 82},
        ],
        "missingInformation": [],
        "applicablePolicy": "Clinical Privacy Protocol CPP-02 / ODR-19",
        "recommendedLevel": 3,
        "recommendedInterventionTitle": "Confidential Occupational / Clinical Welfare Consultation",
        "authorizedDecisionOwner": "Welfare Officer / Clinical Pro",
        "assignedTo": "OCC-CLIN-11",
        "status": "Pending Human Review",
        "followUpDate": "2026-12-01",
        "reviewNotes": "Combined operational load + voluntary fatigue report merits confidential clinical check.",
        "updatedAt": "2026-11-27T06:55:00Z",
    },
]

# 6. Model Registry Store
MODEL_REGISTRY_STORE: List[Dict[str, Any]] = [
    {
        "modelId": "MDL-OP-FATIGUE-01",
        "name": "Operational Fatigue Trajectory Estimator",
        "version": "v2.4.1-synth",
        "maturity": "Prototype Demonstration",
        "calibrationScore": 0.91,
        "subgroupParityDelta": 0.024,
        "driftStatus": "Nominal",
        "lastValidated": "2026-11-22",
        "rollbackVersion": "v2.3.8",
    },
    {
        "modelId": "MDL-CTX-FUSION-02",
        "name": "Contextual Multi-Source Risk Fusion",
        "version": "v1.9.0-shadow",
        "maturity": "Shadow Validation",
        "calibrationScore": 0.87,
        "subgroupParityDelta": 0.031,
        "driftStatus": "Monitor",
        "lastValidated": "2026-11-19",
        "rollbackVersion": "v1.8.4",
    },
    {
        "modelId": "MDL-DQ-COMP-03",
        "name": "Data Quality & Sufficiency Gatekeeper",
        "version": "v3.1.0",
        "maturity": "Validated Production",
        "calibrationScore": 0.97,
        "subgroupParityDelta": 0.008,
        "driftStatus": "Nominal",
        "lastValidated": "2026-11-25",
        "rollbackVersion": "v3.0.2",
    },
]

# 7. Governance & Audit Store
CONSENT_STORE: List[Dict[str, Any]] = [
    {
        "id": "CNS-01",
        "category": "Voluntary Wellness Self-Reports",
        "purpose": "Personal welfare trend tracking & Welfare Officer support when consented",
        "voluntary": True,
        "granted": True,
        "retentionWindow": "180 days rolling (pseudonymized)",
        "lastUpdated": "2026-11-15",
        "accessibleBy": ["Self", "Assigned Welfare Officer (when escalated)"],
    },
    {
        "id": "CNS-03",
        "category": "Optional Wearable / Physiological Signals (P1)",
        "purpose": "Supplemental resting recovery & sleep-window estimation",
        "voluntary": True,
        "granted": False,
        "retentionWindow": "90 days rolling; instant purge on revoke",
        "lastUpdated": "2026-11-02",
        "accessibleBy": ["Self", "Device Integration Service (Encrypted)"],
    },
]

AUDIT_STORE: List[Dict[str, Any]] = [
    {
        "id": "AUD-9921",
        "timestamp": "2026-11-27 12:38:14 IST",
        "actorRole": "Welfare Officer",
        "actorId": "WO-ALPHA-04",
        "action": "READ_WELFARE_STATE",
        "targetResource": "PSK-7402-ALPHA",
        "purposeCode": "HUMAN_REVIEW_WORKFLOW",
        "outcome": "Authorized",
        "ipSegment": "10.24.8.14",
    },
    {
        "id": "AUD-9920",
        "timestamp": "2026-11-27 12:31:02 IST",
        "actorRole": "Commander / Leadership",
        "actorId": "CMD-SECTOR-02",
        "action": "ATTEMPT_INDIVIDUAL_WELLNESS_READ",
        "targetResource": "PSK-3190-BRAVO",
        "purposeCode": "COMMAND_QUERY",
        "outcome": "Denied (ABAC Policy)",
        "ipSegment": "10.24.2.9",
    },
]

WEARABLE_SIGNALS_STORE: List[Dict[str, Any]] = [
    {
        "id": "SIG-401",
        "pseudonymId": "PSK-3190-BRAVO",
        "deviceSource": "Rugged Field Band (Normalized Adapter)",
        "timestamp": "2026-11-27 06:30 IST",
        "signalType": "Sleep Window Duration",
        "normalizedValue": "5h 18m (Unbroken 3h 40m)",
        "signalQualityPct": 88,
        "consentActive": True,
    }
]

NOTIFICATIONS_STORE: List[Dict[str, Any]] = [
    {
        "id": "NTF-01",
        "title": "Pending Welfare Officer Review: PSK-7402-ALPHA",
        "detail": "Elevated state detected after 11 consecutive duty days. Human review required.",
        "severity": "priority",
        "timestamp": "14 mins ago",
        "targetModule": "human-review",
        "unread": True,
        "visibleTo": ["welfare_officer"],
    }
]


def record_audit_event(actor_role: str, action: str, target: str, purpose: str, outcome: str) -> None:
    role_meta = IDENTITY_ROLES.get(actor_role, {"label": actor_role, "actor_code": "UNKNOWN"})
    AUDIT_STORE.insert(
        0,
        {
            "id": f"AUD-{9922 + len(AUDIT_STORE)}",
            "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"),
            "actorRole": role_meta["label"],
            "actorId": role_meta["actor_code"],
            "action": action,
            "targetResource": target,
            "purposeCode": purpose,
            "outcome": outcome,
            "ipSegment": "10.24.8.14",
        },
    )

