"""Automated tests for Task 02: ingestion, data quality, analytics, fusion & case queuing."""

from __future__ import annotations

import os
import sys
import tempfile
import uuid
from datetime import date, timedelta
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
    os.environ.setdefault(_var, f"T2-{uuid.uuid4().hex[:12]}!")
os.environ.setdefault("ENV", "test")
os.environ.setdefault("ALLOW_DEMO_SEED", "true")

from core.data_quality import compute_dataset_quality_overview
from core.intelligence import (
    compute_contextual_fusion,
    compute_operational_load,
    compute_recovery_trajectory,
    ensure_review_case_for_fusion,
)
from core.security import require_roles
from db.base import Base
from db.models import AuditEvent, ConsentRecord, DutyRecord, Personnel, ReviewCase, User, WellnessCheckIn
from db.seed import run_seed
from services.human_review import get_case
from services.operational_data import (
    CsvIngestPayload,
    OperationalDutyInput,
    OperationalIngestPayload,
    ingest_operational_csv,
    ingest_operational_json,
)
from services.organizational_intel import get_cohort_heatmap


def _req(method: str = "GET", path: str = "/") -> Request:
    return Request(
        {
            "type": "http",
            "method": method,
            "path": path,
            "headers": [],
            "client": ("127.0.0.1", 51000),
        }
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


def run_task02_tests() -> None:
    with tempfile.TemporaryDirectory() as tmpdir:
        db_file = Path(tmpdir) / "saksham_task02.db"
        engine, SessionLocal = _make_engine(db_file)

        with SessionLocal() as db:
            run_seed(db)
            run_seed(db)  # Idempotent check

            admin = db.scalar(select(User).where(User.username == "admin.sys"))
            wo_a = db.scalar(select(User).where(User.username == "wo.alpha"))
            wo_b = db.scalar(select(User).where(User.username == "wo.bravo"))
            cmd = db.scalar(select(User).where(User.username == "commander.sector"))
            p_alpha = db.scalar(select(Personnel).where(Personnel.pseudonym_id == "PSK-7402-ALPHA"))
            p_bravo = db.scalar(select(Personnel).where(Personnel.pseudonym_id == "PSK-3190-BRAVO"))
            p_charlie = db.scalar(select(Personnel).where(Personnel.pseudonym_id == "PSK-8841-CHARLIE"))

            # 1. Valid JSON ingestion + invalid record + duplicate detection
            ingest_res = ingest_operational_json(
                OperationalIngestPayload(
                    sourceCode="SRC-CSV-EXH",
                    idempotencyKey="batch-json-001",
                    records=[
                        OperationalDutyInput(
                            pseudonymId="PSK-7402-ALPHA",
                            dutyDate=date(2026, 11, 20),
                            shiftType="Extra Night Watch",
                            durationHours=11.0,
                            isNightDuty=True,
                            restHoursAfter=4.8,
                            trainingLoadLevel="High",
                        ),
                        # Duplicate in same batch
                        OperationalDutyInput(
                            pseudonymId="PSK-7402-ALPHA",
                            dutyDate=date(2026, 11, 20),
                            shiftType="Extra Night Watch",
                            durationHours=11.0,
                            isNightDuty=True,
                            restHoursAfter=4.8,
                            trainingLoadLevel="High",
                        ),
                        # Unknown pseudonym -> rejected
                        OperationalDutyInput(
                            pseudonymId="PSK-UNKNOWN-999",
                            dutyDate=date(2026, 11, 20),
                            shiftType="Day Watch",
                            durationHours=8.0,
                        ),
                    ],
                ),
                _req("POST", "/api/v1/operational/ingest"),
                admin,
                db,
            )
            assert ingest_res["status"] == "partial"
            assert ingest_res["acceptedRecords"] == 1
            assert ingest_res["duplicateRecords"] == 1
            assert ingest_res["rejectedRecords"] == 1

            # 2. Idempotent batch replay returns duplicate status with zero extra rows
            replay = ingest_operational_json(
                OperationalIngestPayload(
                    sourceCode="SRC-CSV-EXH",
                    idempotencyKey="batch-json-001",
                    records=[
                        OperationalDutyInput(
                            pseudonymId="PSK-7402-ALPHA",
                            dutyDate=date(2026, 11, 20),
                            shiftType="Extra Night Watch",
                            durationHours=11.0,
                        )
                    ],
                ),
                _req("POST", "/api/v1/operational/ingest"),
                admin,
                db,
            )
            assert replay["status"] == "duplicate" and replay["idempotentReplay"] is True

            # 3. Valid CSV ingestion including a future-date rejection row
            future_date = (date.today() + timedelta(days=5)).isoformat()
            csv_body = (
                "pseudonymId,dutyDate,shiftType,durationHours,isNightDuty,restHoursAfter,trainingLoadLevel\n"
                "PSK-7402-ALPHA,2026-11-22,CSV Night Watch,10.5,true,5.1,High\n"
                f"PSK-7402-ALPHA,{future_date},Future Shift,8.0,false,7.0,Low\n"
            )
            csv_res = ingest_operational_csv(
                CsvIngestPayload(sourceCode="SRC-CSV-EXH", idempotencyKey="batch-csv-001", csvContent=csv_body),
                _req("POST", "/api/v1/operational/ingest/csv"),
                admin,
                db,
            )
            assert csv_res["acceptedRecords"] == 1 and csv_res["rejectedRecords"] == 1

            # 4. Data Quality & freshness calculations (live, not hardcoded)
            dq = compute_dataset_quality_overview(db)
            assert dq["datasets"]["dutyRecords"]["recordCount"] >= 14
            csv_src = next(s for s in dq["sources"] if s["sourceCode"] == "SRC-CSV-EXH")
            assert csv_src["acceptedRecords"] == 2
            assert csv_src["freshnessHours"] is not None
            assert csv_src["fieldState"] in {"Observed", "Invalid"}
            hrms_src = next(s for s in dq["sources"] if s["sourceCode"] == "SRC-HRMS-FUT")
            assert hrms_src["fieldState"] == "Not applicable"
            assert hrms_src["isExternalConnected"] is False

            # 5. Missing-data & insufficient baseline handling (p_charlie has only 1 duty record)
            charlie_load = compute_operational_load(db, p_charlie)
            assert charlie_load["baselineStatus"] == "Insufficient Baseline"
            assert charlie_load["dutyHoursDeltaPct"] is None  # Never treated as zero!

            # 6. Fatigue & baseline delta calculation on p_alpha (has 6 baseline + 8 recent shifts)
            alpha_load = compute_operational_load(db, p_alpha)
            assert alpha_load["baselineStatus"] == "Available"
            assert alpha_load["nightDutyCount"] >= 6
            assert alpha_load["avgRestHours"] < 6.0
            assert alpha_load["dutyHoursDeltaPct"] > 20.0

            # 7. Recovery trajectory calculation & User-declined consent handling
            charlie_rec = compute_recovery_trajectory(db, p_charlie)
            assert charlie_rec["fieldState"] == "Observed"
            assert charlie_rec["trajectory"] in {"Improving", "Stable", "Deteriorating"}

            # Revoking CNS-01 yields User-declined (never zero/normal)
            cns = db.scalar(
                select(ConsentRecord).where(
                    ConsentRecord.personnel_id == p_charlie.id, ConsentRecord.consent_code == "CNS-01"
                )
            )
            cns.granted = False
            db.commit()
            charlie_rec_optout = compute_recovery_trajectory(db, p_charlie)
            assert charlie_rec_optout["fieldState"] == "User-declined"
            assert charlie_rec_optout["avgSleepQuality"] is None

            # 8. Contextual fusion explanation + duplicate review case prevention
            fusion_alpha = compute_contextual_fusion(db, p_alpha, persist_provenance=True)
            assert fusion_alpha["currentState"] in {"Elevated", "Priority Review"}
            assert fusion_alpha["humanReviewRequired"] is True
            assert len(fusion_alpha["contributingIndicators"]) >= 3
            assert fusion_alpha["applicablePolicy"]

            case_1 = ensure_review_case_for_fusion(db, p_alpha, fusion_alpha)
            case_2 = ensure_review_case_for_fusion(db, p_alpha, fusion_alpha)
            assert case_1 is not None and case_2 is not None and case_1.id == case_2.id

            # Insufficient data NEVER creates a review case
            fusion_bravo = compute_contextual_fusion(db, p_bravo, persist_provenance=True)
            assert fusion_bravo["evidenceCompleteness"] < 60
            assert fusion_bravo["humanReviewRequired"] is False

            # 9. Human-review officer isolation (wo_b blocked from wo_a's case)
            try:
                get_case(case_1.case_code, _req(), wo_b, db)
                raise AssertionError("Officer B must not access Officer A's case")
            except HTTPException as exc:
                assert exc.status_code == 403

            # 10. Commander aggregate-only & min cohort size 15
            cohorts = get_cohort_heatmap(_req(), cmd, db)
            assert all(c["sampleSize"] >= 15 for c in cohorts)
            try:
                require_roles("personnel", "welfare_officer", "clinical_professional")(_req(), cmd, db)
                raise AssertionError("Commander must not access individual analytics")
            except HTTPException as exc:
                assert exc.status_code == 403

            # 11. Audit events persisted
            audits = db.scalars(select(AuditEvent)).all()
            assert any(a.action == "OPERATIONAL_INGESTION_EXECUTED" for a in audits)

        # 12. Persistence across restart (engine dispose & reconnect)
        engine.dispose()
        engine2, SessionLocal2 = _make_engine(db_file)
        try:
            with SessionLocal2() as db2:
                duty_rows = db2.scalars(select(DutyRecord)).all()
                assert len(duty_rows) >= 16
        finally:
            engine2.dispose()


if __name__ == "__main__":
    run_task02_tests()
    print("ALL_TASK02_INTELLIGENCE_TESTS_PASSED")
