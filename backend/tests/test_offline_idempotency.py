"""Tests for Task 04: server-side idempotency, conflict protection, and consent checks on offline retries."""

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
    os.environ.setdefault(_var, f"T4-{uuid.uuid4().hex[:12]}!")
os.environ.setdefault("ENV", "test")
os.environ.setdefault("ALLOW_DEMO_SEED", "true")

from db.base import Base
from db.models import ConsentRecord, User, WellnessCheckIn
from db.seed import run_seed
from services.wellness import WellnessCheckInPayload, submit_checkin


def _req() -> Request:
    return Request({"type": "http", "method": "POST", "path": "/api/v1/wellness/checkins", "headers": [], "client": ("127.0.0.1", 53000)})


def run_task04_tests() -> None:
    with tempfile.TemporaryDirectory() as tmpdir:
        db_file = Path(tmpdir) / "saksham_task04.db"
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
        SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)

        with SessionLocal() as db:
            run_seed(db)
            pers_a = db.scalar(select(User).where(User.username == "personnel.alpha"))
            pers_b = db.scalar(select(User).where(User.username == "personnel.bravo"))

            # 1. First check-in succeeds
            payload = WellnessCheckInPayload(
                id="CHK-IDEM-001",
                date=date(2026, 12, 2),
                sleepQuality=4,
                physicalFatigue=2,
                workloadManageability=4,
                recoverySatisfaction=4,
                voluntaryNote="Offline queued test",
                consentVerified=True,
            )
            r1 = submit_checkin(payload, _req(), pers_a, db)
            assert r1["ok"] is True

            # 2. Retry with SAME idempotency code & SAME owner -> idempotent replay (zero duplicate)
            r2 = submit_checkin(payload, _req(), pers_a, db)
            assert r2["ok"] is True and r2["idempotentReplay"] is True
            rows = db.scalars(select(WellnessCheckIn).where(WellnessCheckIn.checkin_code == "CHK-IDEM-001")).all()
            assert len(rows) == 1

            # 3. Cross-user collision with SAME code -> 409 Conflict
            try:
                submit_checkin(payload, _req(), pers_b, db)
                raise AssertionError("Expected 409 Conflict for cross-user checkin_code collision")
            except HTTPException as exc:
                assert exc.status_code == 409

            # 4. Revoked consent blocks queued sync retry with 403
            cns = db.scalar(
                select(ConsentRecord).where(
                    ConsentRecord.personnel_id == pers_a.personnel_id,
                    ConsentRecord.consent_code == "CNS-01",
                )
            )
            cns.granted = False
            db.commit()
            try:
                submit_checkin(
                    WellnessCheckInPayload(
                        id="CHK-IDEM-002",
                        date=date(2026, 12, 3),
                        sleepQuality=3,
                        physicalFatigue=3,
                        workloadManageability=3,
                        recoverySatisfaction=3,
                        consentVerified=True,
                    ),
                    _req(),
                    pers_a,
                    db,
                )
                raise AssertionError("Expected 403 when consent is withdrawn before sync")
            except HTTPException as exc:
                assert exc.status_code == 403

        engine.dispose()


if __name__ == "__main__":
    run_task04_tests()
    print("ALL_TASK04_OFFLINE_IDEMPOTENCY_TESTS_PASSED")
