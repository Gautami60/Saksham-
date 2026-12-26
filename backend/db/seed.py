"""Idempotent deterministic synthetic seed script for SAKSHAM exhibition data.

Safety guardrails:
- Refuses to run when ENV=production.
- Requires explicit ALLOW_DEMO_SEED=true.
- Passwords MUST be supplied via environment variables; never hardcoded.
- Uses deterministic UUID5 identifiers so repeated execution creates zero duplicates.
"""

from __future__ import annotations

import os
import sys
import uuid
from datetime import date, datetime, timezone
from pathlib import Path

import bcrypt
from sqlalchemy import select
from sqlalchemy.orm import Session

BACKEND_DIR = str(Path(__file__).resolve().parent.parent)
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from config import get_settings
from db.models import (
    AuditEvent,
    ConsentRecord,
    DataSource,
    DutyRecord,
    Notification,
    Personnel,
    ReviewCase,
    User,
    WellnessCheckIn,
)
from db.session import get_session_factory

SEED_NAMESPACE = uuid.UUID("7f3b0c41-9d2e-4f1a-8b2d-5e9a1c0d7f00")


def _det_id(key: str) -> uuid.UUID:
    return uuid.uuid5(SEED_NAMESPACE, key)


def _hash_password(raw_password: str) -> str:
    return bcrypt.hashpw(raw_password.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode("utf-8")


def _require_env_password(var_name: str) -> str:
    value = os.getenv(var_name, "").strip()
    if len(value) < 8:
        raise RuntimeError(
            f"Missing or too-short password in env var {var_name} (minimum 8 characters required for demo seeding)."
        )
    return value


def _upsert_personnel(db: Session, spec: dict, assigned_officer_id: uuid.UUID) -> Personnel:
    existing = db.scalar(select(Personnel).where(Personnel.pseudonym_id == spec["pseudonym_id"]))
    if existing:
        return existing
    record = Personnel(
        id=_det_id(f"personnel:{spec['pseudonym_id']}"),
        assigned_officer_id=assigned_officer_id,
        **spec,
    )
    db.add(record)
    db.flush()
    return record


def _upsert_user(
    db: Session,
    username: str,
    password_env: str,
    *,
    sync_passwords: bool = False,
    **attrs,
) -> User:
    existing = db.scalar(select(User).where(User.username == username))
    if existing:
        if sync_passwords:
            raw_password = _require_env_password(password_env)
            existing.password_hash = _hash_password(raw_password)
            db.flush()
        return existing
    raw_password = _require_env_password(password_env)
    user = User(
        id=_det_id(f"user:{username}"),
        username=username,
        password_hash=_hash_password(raw_password),
        is_active=True,
        **attrs,
    )
    db.add(user)
    db.flush()
    return user


def run_seed(
    db: Session,
    *,
    allow_production_override: bool = False,
    sync_passwords: bool = False,
) -> dict[str, int]:
    settings = get_settings()
    if settings.is_production and not allow_production_override:
        raise RuntimeError("Refusing to run synthetic demo seed when ENV=production.")
    if not settings.allow_demo_seed and not allow_production_override:
        raise RuntimeError("Refusing to seed demo data unless ALLOW_DEMO_SEED=true is explicitly set.")

    # 0. Seed registered data sources (honestly marked as adapter_only where external systems are not connected)
    source_seeds = [
        ("SRC-CSV-EXH", "Controlled CSV Operational Upload (Exhibition)", "csv_upload", "csv_upload", "configured", 24, False),
        ("SRC-HRMS-FUT", "HRMS Integration Adapter (Not Connected)", "hrms", "future_connector", "adapter_only", 24, False),
        ("SRC-DUTY-FUT", "Duty Roster System Adapter (Not Connected)", "duty_schedule", "future_connector", "adapter_only", 24, False),
        ("SRC-WELL-INT", "Voluntary Mobile Wellness Check-Ins (Internal)", "voluntary_wellness", "api_push", "active", 168, False),
    ]
    for scode, sname, scat, sadapter, sstatus, sfresh, sext in source_seeds:
        if not db.scalar(select(DataSource).where(DataSource.source_code == scode)):
            db.add(
                DataSource(
                    id=_det_id(f"source:{scode}"),
                    source_code=scode,
                    name=sname,
                    category=scat,
                    adapter_type=sadapter,
                    connection_status=sstatus,
                    expected_freshness_hours=sfresh,
                    is_external_connected=sext,
                    is_active=True,
                )
            )
    db.flush()

    # 1. Seed non-personnel identity accounts
    wo_alpha = _upsert_user(
        db,
        username="wo.alpha",
        password_env="DEMO_PASSWORD_WELFARE_A",
        sync_passwords=sync_passwords,
        role="welfare_officer",
        actor_code="WO-ALPHA-04",
        display_name="Welfare Officer Alpha (Synthetic)",
        unit_cohort="Sector North — Coy B",
    )
    wo_bravo = _upsert_user(
        db,
        username="wo.bravo",
        password_env="DEMO_PASSWORD_WELFARE_B",
        sync_passwords=sync_passwords,
        role="welfare_officer",
        actor_code="WO-BRAVO-09",
        display_name="Welfare Officer Bravo (Synthetic)",
        unit_cohort="High-Altitude Det-04",
    )
    _upsert_user(
        db,
        username="commander.sector",
        password_env="DEMO_PASSWORD_COMMANDER",
        sync_passwords=sync_passwords,
        role="commander",
        actor_code="CMD-SECTOR-02",
        display_name="Sector Commander (Aggregate Only)",
        unit_cohort="Sector North",
    )
    clinical_user = _upsert_user(
        db,
        username="clinical.occ",
        password_env="DEMO_PASSWORD_CLINICAL",
        sync_passwords=sync_passwords,
        role="clinical_professional",
        actor_code="OCC-CLIN-11",
        display_name="Occupational Clinical Specialist (Synthetic)",
        unit_cohort=None,
    )
    _upsert_user(
        db,
        username="admin.sys",
        password_env="DEMO_PASSWORD_ADMIN",
        sync_passwords=sync_passwords,
        role="system_admin",
        actor_code="SYS-OPS-01",
        display_name="System Administrator (No Wellness Access)",
        unit_cohort=None,
    )
    _upsert_user(
        db,
        username="ml.gov",
        password_env="DEMO_PASSWORD_ML_GOV",
        sync_passwords=sync_passwords,
        role="ml_governance",
        actor_code="GOV-ML-03",
        display_name="ML & Data Governance Officer (Synthetic)",
        unit_cohort=None,
    )

    # 2. Seed pseudonymous personnel records (assigned across two welfare officers for IDOR tests)
    p_alpha = _upsert_personnel(
        db,
        {
            "pseudonym_id": "PSK-7402-ALPHA",
            "display_code": "IND-7402",
            "unit_cohort": "Sector North — Coy B",
            "role_category": "Perimeter & Night Watch",
            "service_band": "6–10 Years",
            "duty_duration_7d_hours": 64.5,
            "night_duty_count_14d": 8,
            "consecutive_duty_days": 11,
            "deployment_category": "Field Rotation",
            "deployment_days": 84,
            "training_load_level": "Moderate",
            "rest_hours_avg_7d": 5.2,
            "recovery_debt_index": 68,
            "current_state": "Elevated",
            "trajectory": "Deteriorating",
            "confidence": "Moderate",
            "evidence_completeness": 78,
            "contributing_indicators": [
                "Increased night-duty exposure (8 shifts / 14d)",
                "Reduced recovery opportunity (5.2h avg rest window)",
                "11 consecutive duty days without rotation break",
            ],
            "recommended_next_step": "Authorized welfare review",
            "human_review_status": "Pending Human Review",
            "baseline_confidence": "Moderate",
            "data_sufficiency_pct": 82,
            "wearable_linked": False,
            "last_check_in_at": "2026-11-26T21:15:00Z",
        },
        assigned_officer_id=wo_alpha.id,
    )
    p_bravo = _upsert_personnel(
        db,
        {
            "pseudonym_id": "PSK-3190-BRAVO",
            "display_code": "IND-3190",
            "unit_cohort": "High-Altitude Det-04",
            "role_category": "Logistics & Convoy Escort",
            "service_band": "3–5 Years",
            "duty_duration_7d_hours": 58.0,
            "night_duty_count_14d": 5,
            "consecutive_duty_days": 9,
            "deployment_category": "High-Altitude",
            "deployment_days": 112,
            "training_load_level": "High",
            "rest_hours_avg_7d": 5.8,
            "recovery_debt_index": 61,
            "current_state": "Priority Review",
            "trajectory": "Deteriorating",
            "confidence": "High",
            "evidence_completeness": 89,
            "contributing_indicators": [
                "Extended high-altitude deployment (112 days)",
                "High training load combined with convoy duty hours",
                "Self-reported sleep disruption across 3 check-ins",
            ],
            "recommended_next_step": "Welfare Officer review + Level 2 rotation assessment",
            "human_review_status": "Pending Human Review",
            "baseline_confidence": "High",
            "data_sufficiency_pct": 91,
            "wearable_linked": True,
            "last_check_in_at": "2026-11-27T06:40:00Z",
        },
        assigned_officer_id=wo_bravo.id,
    )
    p_charlie = _upsert_personnel(
        db,
        {
            "pseudonym_id": "PSK-8841-CHARLIE",
            "display_code": "IND-8841",
            "unit_cohort": "Sector Central — Coy A",
            "role_category": "Communications & Signal Ops",
            "service_band": "6–10 Years",
            "duty_duration_7d_hours": 47.0,
            "night_duty_count_14d": 3,
            "consecutive_duty_days": 5,
            "deployment_category": "Static",
            "deployment_days": 38,
            "training_load_level": "Low",
            "rest_hours_avg_7d": 6.9,
            "recovery_debt_index": 31,
            "current_state": "Baseline",
            "trajectory": "Stable",
            "confidence": "High",
            "evidence_completeness": 94,
            "contributing_indicators": [
                "Duty hours within personal 90-day baseline band",
                "Consistent rest windows and scheduled leave cycle",
            ],
            "recommended_next_step": "Continue routine self-management",
            "human_review_status": "No Intervention Required",
            "baseline_confidence": "High",
            "data_sufficiency_pct": 94,
            "wearable_linked": False,
            "last_check_in_at": "2026-11-27T07:05:00Z",
        },
        assigned_officer_id=wo_alpha.id,
    )

    # 3. Seed self-service personnel accounts linked to specific pseudonym records
    _upsert_user(
        db,
        username="personnel.alpha",
        password_env="DEMO_PASSWORD_PERSONNEL_A",
        sync_passwords=sync_passwords,
        role="personnel",
        actor_code="IND-8841-K",
        display_name="Personnel Alpha (Synthetic Self-View)",
        unit_cohort=p_charlie.unit_cohort,
        personnel_id=p_charlie.id,
    )
    _upsert_user(
        db,
        username="personnel.bravo",
        password_env="DEMO_PASSWORD_PERSONNEL_B",
        sync_passwords=sync_passwords,
        role="personnel",
        actor_code="IND-7402-K",
        display_name="Personnel Bravo (Synthetic Self-View)",
        unit_cohort=p_alpha.unit_cohort,
        personnel_id=p_alpha.id,
    )

    # 4. Seed duty records (historical baseline + recent 14d window for deterministic analytics)
    from datetime import timedelta

    base_ref = date(2026, 11, 27)
    duty_seeds = [
        # p_alpha: 6 historical baseline shifts + 6 elevated recent shifts
        (p_alpha.id, base_ref - timedelta(days=45), "Day Watch", 8.0, False, 7.5, "Low"),
        (p_alpha.id, base_ref - timedelta(days=40), "Day Watch", 8.0, False, 7.2, "Moderate"),
        (p_alpha.id, base_ref - timedelta(days=35), "Day Watch", 8.0, False, 7.0, "Low"),
        (p_alpha.id, base_ref - timedelta(days=30), "Night Watch", 8.5, True, 6.8, "Moderate"),
        (p_alpha.id, base_ref - timedelta(days=25), "Day Watch", 8.0, False, 7.4, "Low"),
        (p_alpha.id, base_ref - timedelta(days=20), "Day Watch", 8.0, False, 7.1, "Moderate"),
        (p_alpha.id, base_ref - timedelta(days=10), "Night Watch", 11.0, True, 5.2, "High"),
        (p_alpha.id, base_ref - timedelta(days=8), "Night Watch", 11.5, True, 5.0, "High"),
        (p_alpha.id, base_ref - timedelta(days=6), "Night Watch", 10.5, True, 5.3, "Moderate"),
        (p_alpha.id, base_ref - timedelta(days=4), "Night Watch", 12.0, True, 4.9, "High"),
        (p_alpha.id, base_ref - timedelta(days=2), "Night Watch", 10.5, True, 5.1, "Moderate"),
        (p_alpha.id, base_ref - timedelta(days=1), "Night Watch", 11.0, True, 5.0, "High"),
        # p_bravo: high-altitude convoy shifts
        (p_bravo.id, date(2026, 11, 26), "Convoy Escort", 9.5, False, 5.8, "High"),
        # p_charlie: nominal baseline day shifts
        (p_charlie.id, date(2026, 11, 26), "Day Signal Shift", 8.0, False, 7.0, "Low"),
    ]
    for pid, d_date, s_type, dur, is_night, rest, load in duty_seeds:
        exists = db.scalar(
            select(DutyRecord).where(
                DutyRecord.personnel_id == pid,
                DutyRecord.duty_date == d_date,
                DutyRecord.shift_type == s_type,
            )
        )
        if not exists:
            db.add(
                DutyRecord(
                    id=_det_id(f"duty:{pid}:{d_date}:{s_type}"),
                    personnel_id=pid,
                    duty_date=d_date,
                    shift_type=s_type,
                    duration_hours=dur,
                    is_night_duty=is_night,
                    rest_hours_after=rest,
                    training_load_level=load,
                )
            )

    # 5. Seed consent records (idempotent per personnel + consent_code)
    consent_templates = [
        (
            "CNS-01",
            "Voluntary Wellness Self-Reports",
            "Personal welfare trend tracking & Welfare Officer support when consented",
            True,
            True,
            "180 days rolling (pseudonymized)",
            ["Self", "Assigned Welfare Officer (when escalated)"],
        ),
        (
            "CNS-02",
            "Operational Duty & Recovery Scheduling",
            "Workload fatigue intelligence & rotation protection",
            False,
            True,
            "365 days (organizational policy)",
            ["Assigned Welfare Officer"],
        ),
        (
            "CNS-03",
            "Optional Wearable / Physiological Signals (P1)",
            "Supplemental resting recovery & sleep-window estimation",
            True,
            False,
            "90 days rolling; instant purge on revoke",
            ["Self"],
        ),
    ]
    for p_rec in (p_alpha, p_bravo, p_charlie):
        for code, cat, purpose, voluntary, granted, retention, accessible in consent_templates:
            exists = db.scalar(
                select(ConsentRecord).where(
                    ConsentRecord.personnel_id == p_rec.id,
                    ConsentRecord.consent_code == code,
                )
            )
            if not exists:
                db.add(
                    ConsentRecord(
                        id=_det_id(f"consent:{p_rec.id}:{code}"),
                        consent_code=code,
                        personnel_id=p_rec.id,
                        category=cat,
                        purpose=purpose,
                        voluntary=voluntary,
                        granted=granted,
                        retention_window=retention,
                        accessible_by=accessible,
                    )
                )

    # 6. Seed voluntary wellness check-ins
    checkin_seeds = [
        (
            "CHK-904",
            p_charlie.id,
            date(2026, 11, 27),
            4,
            2,
            4,
            4,
            "Rested well after routine daytime communications shift.",
            False,
        ),
        (
            "CHK-892",
            p_charlie.id,
            date(2026, 11, 24),
            3,
            3,
            3,
            3,
            "Minor fatigue after maintenance drill.",
            False,
        ),
        (
            "CHK-911",
            p_alpha.id,
            date(2026, 11, 26),
            2,
            4,
            2,
            2,
            "Reduced rest window following consecutive night watches.",
            False,
        ),
    ]
    for code, pid, c_date, sleep, fatigue, work, rec, note, urgent in checkin_seeds:
        if not db.scalar(select(WellnessCheckIn).where(WellnessCheckIn.checkin_code == code)):
            db.add(
                WellnessCheckIn(
                    id=_det_id(f"checkin:{code}"),
                    checkin_code=code,
                    personnel_id=pid,
                    checkin_date=c_date,
                    sleep_quality=sleep,
                    physical_fatigue=fatigue,
                    workload_manageability=work,
                    recovery_satisfaction=rec,
                    voluntary_note=note,
                    urgent_support_requested=urgent,
                    consent_verified=True,
                    sync_status="Synced",
                )
            )

    # 7. Seed human review cases (assigned separately to WO-ALPHA-04 and WO-BRAVO-09)
    case_seeds = [
        {
            "case_code": "REV-2026-0418",
            "personnel_id": p_alpha.id,
            "assigned_officer_id": wo_alpha.id,
            "clinical_assignee_id": None,
            "unit_cohort": p_alpha.unit_cohort,
            "detected_pattern": "Sustained night-duty clustering with shrinking inter-shift recovery window",
            "evidence_sources": [
                {"source": "Duty Roster & Watch Feed", "freshness": "14m ago", "completeness": 96},
                {"source": "Leave & Recovery Ledger", "freshness": "2h ago", "completeness": 88},
                {"source": "Voluntary Wellness Check-In", "freshness": "15h ago", "completeness": 64},
            ],
            "missing_information": ["Optional wearable sleep window not enrolled (non-blocking)"],
            "applicable_policy": "Operational Duty Roster Policy ODR-19",
            "recommended_level": 2,
            "recommended_intervention_title": "Temporary Night-Duty Rotation Cap & Leave Decompression",
            "authorized_decision_owner": "Welfare Officer",
            "status": "Pending Human Review",
            "evidence_completeness": 78,
            "follow_up_date": date(2026, 12, 3),
            "review_notes": "Awaiting Welfare Officer Alpha verification of upcoming 72h perimeter watch roster.",
        },
        {
            "case_code": "REV-2026-0415",
            "personnel_id": p_bravo.id,
            "assigned_officer_id": wo_bravo.id,
            "clinical_assignee_id": clinical_user.id,
            "unit_cohort": p_bravo.unit_cohort,
            "detected_pattern": "Extended high-altitude deployment fatigue paired with high training cadence",
            "evidence_sources": [
                {"source": "Deployment & Altitude Log", "freshness": "30m ago", "completeness": 95},
                {"source": "Voluntary Wellness Check-In", "freshness": "6h ago", "completeness": 90},
                {"source": "Optional P1 Physiological Band", "freshness": "45m ago", "completeness": 82},
            ],
            "missing_information": [],
            "applicable_policy": "Clinical Privacy Protocol CPP-02 / ODR-19",
            "recommended_level": 3,
            "recommended_intervention_title": "Confidential Occupational / Clinical Welfare Consultation",
            "authorized_decision_owner": "Welfare Officer / Clinical Pro",
            "status": "Pending Human Review",
            "evidence_completeness": 89,
            "follow_up_date": date(2026, 12, 1),
            "review_notes": "Combined operational load + voluntary fatigue report merits confidential clinical check.",
        },
    ]
    for spec in case_seeds:
        if not db.scalar(select(ReviewCase).where(ReviewCase.case_code == spec["case_code"])):
            db.add(ReviewCase(id=_det_id(f"case:{spec['case_code']}"), **spec))

    # 8. Seed notifications
    if not db.scalar(select(Notification).where(Notification.notification_code == "NTF-SEED-01")):
        db.add(
            Notification(
                id=_det_id("notification:NTF-SEED-01"),
                notification_code="NTF-SEED-01",
                recipient_user_id=wo_alpha.id,
                visible_to_roles=["welfare_officer"],
                title="Pending Welfare Review: PSK-7402-ALPHA",
                detail="Elevated state detected after 11 consecutive duty days. Human review required.",
                severity="priority",
                target_module="human-review",
                unread=True,
            )
        )
    if not db.scalar(select(Notification).where(Notification.notification_code == "NTF-SEED-02")):
        db.add(
            Notification(
                id=_det_id("notification:NTF-SEED-02"),
                notification_code="NTF-SEED-02",
                recipient_user_id=clinical_user.id,
                visible_to_roles=["clinical_professional"],
                title="Authorized Referral Assigned: REV-2026-0415",
                detail="Level 3 confidential consultation assigned for High-Altitude Det-04 case.",
                severity="warning",
                target_module="human-review",
                unread=True,
            )
        )

    # 9. Seed baseline audit event
    if not db.scalar(select(AuditEvent).where(AuditEvent.event_code == "AUD-SEED-0001")):
        db.add(
            AuditEvent(
                id=_det_id("audit:AUD-SEED-0001"),
                event_code="AUD-SEED-0001",
                actor_user_id=None,
                actor_role="System Seed",
                actor_code="SEED-SYNTHETIC",
                action="EXHIBITION_DATA_SEEDED",
                target_resource="SYNTHETIC_DATASET_V1",
                purpose_code="DEMO_INITIALIZATION",
                outcome="Authorized",
                client_ip=None,
                created_at=datetime.now(timezone.utc),
            )
        )

    db.commit()
    return {
        "users": len(db.scalars(select(User.id)).all()),
        "personnel": len(db.scalars(select(Personnel.id)).all()),
        "review_cases": len(db.scalars(select(ReviewCase.id)).all()),
        "consents": len(db.scalars(select(ConsentRecord.id)).all()),
        "wellness_checkins": len(db.scalars(select(WellnessCheckIn.id)).all()),
    }


def main() -> None:
    sync_passwords = "--sync-passwords" in sys.argv[1:]
    session_factory = get_session_factory()
    with session_factory() as db:
        counts = run_seed(db, sync_passwords=sync_passwords)
        mode = " (passwords synced)" if sync_passwords else ""
        print(f"SAKSHAM synthetic seed completed (idempotent){mode}:", counts)


if __name__ == "__main__":
    main()
