"""Automated tests for Task 03: review state machine, interventions, outcomes & aggregate summary."""

from __future__ import annotations

import os
import sys
import tempfile
import uuid
from datetime import date
from pathlib import Path

from fastapi import HTTPException
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from starlette.requests import Request

BACKEND_DIR = str(Path(__file__).resolve().parent.parent)
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

for _var in (
    "DEMO_PASSWORD_WELFARE_A",
    "DEMO_PASSWORD_WELFARE_B",
    "DEMO_PASSWORD_PERSONNEL_A",
    "DEMO_PASSWORD_PERSONNEL_B",
    "DEMO_PASSWORD_COMMANDER",
    "DEMO_PASSWORD_CLINICAL",
    "DEMO_PASSWORD_ADMIN",
    "DEMO_PASSWORD_ML_GOV",
):
    os.environ.setdefault(_var, f"T3-{uuid.uuid4().hex[:12]}!")
os.environ.setdefault("ENV", "test")
os.environ.setdefault("ALLOW_DEMO_SEED", "true")

from db.base import Base
from db.models import AuditEvent, ConsentRecord, Intervention, OutcomeMeasurement, Personnel, User
from db.seed import run_seed
from services.human_review import CaseDecisionPayload, decide_case, list_case_decisions
from services.intervention import (
    CreateInterventionPayload,
    OutcomeMeasurementPayload,
    approve_and_initiate_intervention,
    create_intervention,
    list_intervention_outcomes,
    measure_intervention_outcome,
)
from services.organizational_intel import get_dashboard_summary


def _req(method: str = "GET", path: str = "/") -> Request:
    return Request(
        {"type": "http", "method": method, "path": path, "headers": [], "client": ("127.0.0.1", 52000)}
    )


def _make_engine(db_file: Path):
    test_url = os.getenv("TEST_DATABASE_URL")
    if test_url:
        engine = create_engine(test_url, future=True)
    else:
        engine = create_engine(
            f"sqlite:///{db_file.as_posix()}",
            future=True,
            execution_options={"schema_translate_map": {"identity": None, "public": None}},
        )
    Base.metadata.create_all(engine)
    return engine, sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def run_task03_tests() -> None:
    with tempfile.TemporaryDirectory() as tmpdir:
        db_file = Path(tmpdir) / "saksham_task03.db"
        engine, SessionLocal = _make_engine(db_file)

        with SessionLocal() as db:
            run_seed(db)
            wo_a = db.scalar(select(User).where(User.username == "wo.alpha"))
            wo_b = db.scalar(select(User).where(User.username == "wo.bravo"))
            cmd = db.scalar(select(User).where(User.username == "commander.sector"))
            admin = db.scalar(select(User).where(User.username == "admin.sys"))
            p_alpha = db.scalar(select(Personnel).where(Personnel.pseudonym_id == "PSK-7402-ALPHA"))

            # 1. Invalid state transition rejected (Pending Human Review -> Closed)
            try:
                decide_case(
                    "REV-2026-0418",
                    CaseDecisionPayload(
                        status="Closed",
                        decisionReason="Trying illegal skip",
                        followUpDate=date(2026, 12, 10),
                    ),
                    _req("POST"),
                    wo_a,
                    db,
                )
                raise AssertionError("Expected 409 for invalid transition")
            except HTTPException as exc:
                assert exc.status_code == 409

            # 2. Valid transition: Pending Human Review -> Under Review -> Accepted
            r1 = decide_case(
                "REV-2026-0418",
                CaseDecisionPayload(
                    status="Under Review",
                    decisionReason="Reviewing roster history and rest windows",
                    followUpDate=date(2026, 12, 8),
                    evidenceRef="DUTY-LEDGER-2026-11",
                ),
                _req("POST"),
                wo_a,
                db,
            )
            assert r1["case"]["status"] == "Under Review"

            # Mandatory reason check on Modified/Rejected
            try:
                decide_case(
                    "REV-2026-0418",
                    CaseDecisionPayload(status="Modified", decisionReason=" ", followUpDate=date(2026, 12, 8)),
                    _req("POST"),
                    wo_a,
                    db,
                )
                raise AssertionError("Expected 422 for blank reason on Modified")
            except HTTPException as exc:
                assert exc.status_code == 422

            r2 = decide_case(
                "REV-2026-0418",
                CaseDecisionPayload(
                    status="Accepted",
                    decisionReason="Approved Level 2 night-watch cap after review",
                    followUpDate=date(2026, 12, 12),
                ),
                _req("POST"),
                wo_a,
                db,
            )
            assert r2["case"]["status"] == "Accepted"

            # Immutable decision history preserves both records
            history = list_case_decisions("REV-2026-0418", _req(), wo_a, db)
            assert len(history) == 2

            # 3. Officer B cannot create or approve interventions on Officer A's case
            try:
                create_intervention(
                    CreateInterventionPayload(
                        caseCode="REV-2026-0418",
                        category="Duty and Workload Adjustment",
                        title="Night watch cap",
                        description="Limit consecutive nights",
                        reasonForRecommendation="High density",
                        targetFollowUpDate=date(2026, 12, 12),
                    ),
                    _req("POST"),
                    wo_b,
                    db,
                )
                raise AssertionError("Officer B must be blocked from Officer A's case")
            except HTTPException as exc:
                assert exc.status_code == 403

            # 4. Officer A creates intervention (starts Pending Approval, never auto-approved)
            int_rec = create_intervention(
                CreateInterventionPayload(
                    caseCode="REV-2026-0418",
                    category="Duty and Workload Adjustment",
                    title="Temporary Night-Duty Cap",
                    description="Cap consecutive night watches to 2 shifts max for 14 days.",
                    reasonForRecommendation="Sustained night-duty clustering with low rest.",
                    targetFollowUpDate=date(2026, 12, 12),
                    supportingEvidence=["REV-2026-0418"],
                ),
                _req("POST"),
                wo_a,
                db,
            )
            assert int_rec["approvalStatus"] == "Pending Approval"
            assert int_rec["approvedBy"] is None

            # Duplicate category on same case prevented
            try:
                create_intervention(
                    CreateInterventionPayload(
                        caseCode="REV-2026-0418",
                        category="Duty and Workload Adjustment",
                        title="Duplicate",
                        description="Duplicate attempt",
                        reasonForRecommendation="Duplicate",
                        targetFollowUpDate=date(2026, 12, 12),
                    ),
                    _req("POST"),
                    wo_a,
                    db,
                )
                raise AssertionError("Expected 409 for duplicate intervention category")
            except HTTPException as exc:
                assert exc.status_code == 409

            # Officer B cannot approve Officer A's intervention
            try:
                approve_and_initiate_intervention(int_rec["interventionCode"], _req("POST"), wo_b, db)
                raise AssertionError("Officer B must not approve Officer A's intervention")
            except HTTPException as exc:
                assert exc.status_code == 403

            # Officer A approves -> Active, case moves to Intervention Initiated
            approved = approve_and_initiate_intervention(int_rec["interventionCode"], _req("POST"), wo_a, db)
            assert approved["approvalStatus"] == "Active"
            assert approved["approvedBy"] == wo_a.actor_code

            # 5. Outcome measurement respects consent withdrawal (wellness snapshot withheld)
            cns = db.scalar(
                select(ConsentRecord).where(
                    ConsentRecord.personnel_id == p_alpha.id, ConsentRecord.consent_code == "CNS-01"
                )
            )
            cns.granted = False
            db.commit()

            outcome = measure_intervention_outcome(
                int_rec["interventionCode"],
                OutcomeMeasurementPayload(
                    outcomeClassification="Inconclusive",
                    reviewerAssessment="Operational hours pending next cycle; wellness consent withdrawn.",
                    actualCompletionDate=date(2026, 12, 14),
                ),
                _req("POST"),
                wo_a,
                db,
            )
            assert outcome["outcomeClassification"] == "Inconclusive"
            assert outcome["preWellnessSnapshot"]["fieldState"] == "User-declined"
            assert "causal" in outcome["causalCaveat"].lower()

            outcomes = list_intervention_outcomes(int_rec["interventionCode"], _req(), wo_a, db)
            assert len(outcomes) == 1

            # 6. Commander & System Admin aggregate-only dashboard summary (no individual counts leaked)
            cmd_summary = get_dashboard_summary(_req(), cmd, db)
            assert cmd_summary["pendingHumanReviews"] is None
            assert cmd_summary["activeInterventions"] is None
            assert cmd_summary["minCohortAggregationSize"] >= 15

            adm_summary = get_dashboard_summary(_req(), admin, db)
            assert adm_summary["pendingHumanReviews"] is None
            assert adm_summary["activeInterventions"] is None

            wo_summary = get_dashboard_summary(_req(), wo_a, db)
            assert wo_summary["pendingHumanReviews"] is not None

            # Verify audit events persisted
            audits = db.scalars(select(AuditEvent)).all()
            assert any(a.action == "INTERVENTION_APPROVED_AND_INITIATED" for a in audits)
            assert any(a.action == "INTERVENTION_OUTCOME_MEASURED" for a in audits)

        # 7. Persistence across engine dispose & reconnect
        engine.dispose()
        engine2, SessionLocal2 = _make_engine(db_file)
        try:
            with SessionLocal2() as db2:
                assert db2.scalar(select(Intervention)) is not None
                assert db2.scalar(select(OutcomeMeasurement)) is not None
        finally:
            engine2.dispose()


if __name__ == "__main__":
    run_task03_tests()
    print("ALL_TASK03_CLOSED_LOOP_TESTS_PASSED")
