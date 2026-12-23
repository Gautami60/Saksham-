"""Comprehensive authentication, authorization, IDOR, consent, and persistence tests.

Uses an isolated SQLAlchemy 2.x database (defaults to TEST_DATABASE_URL if set,
otherwise an isolated temporary SQLite file with schema translation so every
security, session, consent, audit, and restart-persistence rule executes cleanly).
"""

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

BACKEND_DIR = str(Path(__file__).resolve().parent.parent)
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

# Supply ephemeral test-only seed passwords via env (never hardcoded production secrets)
TEST_ENV_PASSWORDS = {
    "DEMO_PASSWORD_WELFARE_A": f"Woa-{uuid.uuid4().hex[:12]}!",
    "DEMO_PASSWORD_WELFARE_B": f"Wob-{uuid.uuid4().hex[:12]}!",
    "DEMO_PASSWORD_PERSONNEL_A": f"Paa-{uuid.uuid4().hex[:12]}!",
    "DEMO_PASSWORD_PERSONNEL_B": f"Pbb-{uuid.uuid4().hex[:12]}!",
    "DEMO_PASSWORD_COMMANDER": f"Cmd-{uuid.uuid4().hex[:12]}!",
    "DEMO_PASSWORD_CLINICAL": f"Cln-{uuid.uuid4().hex[:12]}!",
    "DEMO_PASSWORD_ADMIN": f"Adm-{uuid.uuid4().hex[:12]}!",
    "DEMO_PASSWORD_ML_GOV": f"Mlg-{uuid.uuid4().hex[:12]}!",
}
for _k, _v in TEST_ENV_PASSWORDS.items():
    os.environ.setdefault(_k, _v)
os.environ.setdefault("ENV", "test")
os.environ.setdefault("ALLOW_DEMO_SEED", "true")

from fastapi import Response
from starlette.requests import Request

from config import get_settings
from core.security import get_current_user, require_roles, utcnow
from db.base import Base
from db.models import AuditEvent, ConsentRecord, ReviewCase, User, UserSession, WellnessCheckIn
from db.seed import run_seed
from services.governance_audit import ConsentUpdatePayload, list_audit_logs, list_consents, update_consent
from services.human_review import CaseDecisionPayload, decide_case, get_case, list_cases
from services.identity_access import LoginPayload, get_me, login, logout
from services.organizational_intel import get_cohort_heatmap
from services.personnel import get_personnel_by_pseudonym, list_personnel
from services.wellness import WellnessCheckInPayload, list_checkins, submit_checkin


def _make_request(
    method: str = "GET",
    path: str = "/",
    headers: dict[str, str] | None = None,
    cookies: dict[str, str] | None = None,
) -> Request:
    raw_headers: list[tuple[bytes, bytes]] = []
    for k, v in (headers or {}).items():
        raw_headers.append((k.lower().encode("latin-1"), v.encode("latin-1")))
    if cookies:
        cookie_str = "; ".join(f"{k}={v}" for k, v in cookies.items())
        raw_headers.append((b"cookie", cookie_str.encode("latin-1")))
    scope = {
        "type": "http",
        "method": method,
        "path": path,
        "headers": raw_headers,
        "client": ("127.0.0.1", 50000),
    }
    return Request(scope)


def _create_isolated_session_factory(db_path: Path):
    test_url = os.getenv("TEST_DATABASE_URL")
    if test_url:
        engine = create_engine(test_url, future=True)
        Base.metadata.create_all(engine)
    else:
        # Map PostgreSQL 'identity' schema to default schema when running SQLite unit test fallback
        engine = create_engine(
            f"sqlite:///{db_path.as_posix()}",
            future=True,
            execution_options={"schema_translate_map": {"identity": None, "public": None}},
        )
        Base.metadata.create_all(engine)
    return engine, sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def _login_user(db, username: str, password: str):
    settings = get_settings()
    resp = Response()
    req = _make_request(method="POST", path="/api/v1/identity/login")
    result = login(LoginPayload(username=username, password=password), req, resp, db)
    # Parse session cookie value from Set-Cookie header
    cookie_val = None
    for k, v in resp.raw_headers:
        if k.lower() == b"set-cookie":
            text = v.decode("latin-1")
            if text.startswith(f"{settings.session_cookie_name}="):
                cookie_val = text.split("=", 1)[1].split(";", 1)[0]
    assert cookie_val, "Expected HttpOnly session cookie to be set"
    return result, cookie_val


def run_all_tests() -> None:
    with tempfile.TemporaryDirectory() as tmpdir:
        db_file = Path(tmpdir) / "saksham_test.db"
        engine, SessionLocal = _create_isolated_session_factory(db_file)
        settings = get_settings()

        # 1. Repeated seed execution creates zero duplicates
        with SessionLocal() as db:
            counts_first = run_seed(db)
            counts_second = run_seed(db)
            assert counts_first == counts_second, f"Seed not idempotent: {counts_first} != {counts_second}"

        # 2. Unauthenticated request returns 401 (even with spoofed X-Saksham-Role header)
        with SessionLocal() as db:
            req_anon = _make_request(headers={"X-Saksham-Role": "welfare_officer"})
            try:
                get_current_user(req_anon, db)
                raise AssertionError("Expected 401 for unauthenticated request")
            except HTTPException as exc:
                assert exc.status_code == 401

        # 3. Invalid credentials rejected with 401
        with SessionLocal() as db:
            try:
                login(
                    LoginPayload(username="wo.alpha", password="wrong-password"),
                    _make_request("POST", "/api/v1/identity/login"),
                    Response(),
                    db,
                )
                raise AssertionError("Expected 401 for invalid password")
            except HTTPException as exc:
                assert exc.status_code == 401

        # 4. Login + get_me + CSRF check + logout revocation + expired session rejection
        with SessionLocal() as db:
            wo_a_login, wo_a_cookie = _login_user(db, "wo.alpha", os.environ["DEMO_PASSWORD_WELFARE_A"])
            wo_a_csrf = wo_a_login["csrfToken"]

            # Valid session passes /me
            wo_a_user = get_current_user(
                _make_request(cookies={settings.session_cookie_name: wo_a_cookie}), db
            )
            assert get_me(wo_a_user)["user"]["role"] == "welfare_officer"

            # Cookie mutation WITHOUT CSRF token is rejected with 403
            try:
                get_current_user(
                    _make_request("POST", "/api/v1/human-review/cases/REV-2026-0418/decision", cookies={settings.session_cookie_name: wo_a_cookie}),
                    db,
                )
                raise AssertionError("Expected 403 for missing CSRF token")
            except HTTPException as exc:
                assert exc.status_code == 403

            # Revoke via logout -> rejected with 401
            req_logout = _make_request(
                "POST",
                "/api/v1/identity/logout",
                headers={"X-CSRF-Token": wo_a_csrf},
                cookies={settings.session_cookie_name: wo_a_cookie},
            )
            logout(req_logout, Response(), wo_a_user, db)
            try:
                get_current_user(_make_request(cookies={settings.session_cookie_name: wo_a_cookie}), db)
                raise AssertionError("Expected 401 for revoked session")
            except HTTPException as exc:
                assert exc.status_code == 401

            # Expired session -> rejected with 401
            _, exp_cookie = _login_user(db, "wo.alpha", os.environ["DEMO_PASSWORD_WELFARE_A"])
            latest_session = db.scalars(select(UserSession).order_by(UserSession.created_at.desc())).first()
            latest_session.expires_at = utcnow() - timedelta(minutes=5)
            db.commit()
            try:
                get_current_user(_make_request(cookies={settings.session_cookie_name: exp_cookie}), db)
                raise AssertionError("Expected 401 for expired session")
            except HTTPException as exc:
                assert exc.status_code == 401

        # 5. RBAC/ABAC & IDOR checks
        with SessionLocal() as db:
            cmd_user = db.scalar(select(User).where(User.username == "commander.sector"))
            admin_user = db.scalar(select(User).where(User.username == "admin.sys"))
            wo_a = db.scalar(select(User).where(User.username == "wo.alpha"))
            wo_b = db.scalar(select(User).where(User.username == "wo.bravo"))
            pers_a = db.scalar(select(User).where(User.username == "personnel.alpha"))
            pers_b = db.scalar(select(User).where(User.username == "personnel.bravo"))

            # Commander blocked from individual personnel & wellness endpoints (even with spoofed header)
            spoof_req = _make_request(headers={"X-Saksham-Role": "welfare_officer"})
            try:
                require_roles("personnel", "welfare_officer", "clinical_professional")(spoof_req, cmd_user, db)
                raise AssertionError("Commander must be denied individual personnel access")
            except HTTPException as exc:
                assert exc.status_code == 403

            # Commander CAN access aggregate cohort heatmap with sampleSize >= 15
            cohorts = get_cohort_heatmap(_make_request(), cmd_user, db)
            assert len(cohorts) > 0 and all(c["sampleSize"] >= 15 for c in cohorts)

            # System Admin blocked from wellness check-ins
            try:
                require_roles("personnel", "welfare_officer", "clinical_professional")(_make_request(), admin_user, db)
                raise AssertionError("System Admin must be denied wellness access")
            except HTTPException as exc:
                assert exc.status_code == 403

            # Welfare Officer A cannot access Welfare Officer B's assigned case (REV-2026-0415)
            try:
                get_case("REV-2026-0415", _make_request(), wo_a, db)
                raise AssertionError("Welfare Officer A must not access Officer B's case")
            except HTTPException as exc:
                assert exc.status_code == 403

            # Welfare Officer A CAN see & decide their own case (REV-2026-0418)
            wo_a_cases = list_cases(_make_request(), wo_a, db)
            assert all(c["caseId"] != "REV-2026-0415" for c in wo_a_cases)
            decision_res = decide_case(
                "REV-2026-0418",
                CaseDecisionPayload(
                    status="Modified",
                    decisionReason="Rebalanced watch roster to cap consecutive night duties.",
                    followUpDate=date(2026, 12, 10),
                ),
                _make_request("POST"),
                wo_a,
                db,
            )
            assert decision_res["ok"] is True

            # Personnel A cannot read Personnel B's profile or wellness check-ins
            try:
                get_personnel_by_pseudonym("PSK-7402-ALPHA", _make_request(), pers_a, db)
                raise AssertionError("Personnel A must not access Personnel B's profile")
            except HTTPException as exc:
                assert exc.status_code == 403
            try:
                list_checkins(_make_request(), "PSK-7402-ALPHA", pers_a, db)
                raise AssertionError("Personnel A must not access Personnel B's wellness check-ins")
            except HTTPException as exc:
                assert exc.status_code == 403

            # Personnel A CAN read own profile & consents
            own_list = list_personnel(_make_request(), pers_a, db)
            assert len(own_list) == 1 and own_list[0]["pseudonymId"] == "PSK-8841-CHARLIE"
            own_consents = list_consents(_make_request(), pers_a, db)
            assert any(c["id"] == "CNS-01" for c in own_consents)

            # 6. Consent revocation blocks wellness check-in writes
            update_consent("CNS-01", ConsentUpdatePayload(granted=False), _make_request("PATCH"), pers_a, db)
            try:
                submit_checkin(
                    WellnessCheckInPayload(
                        date=date(2026, 12, 1),
                        sleepQuality=4,
                        physicalFatigue=2,
                        workloadManageability=4,
                        recoverySatisfaction=4,
                        consentVerified=True,
                    ),
                    _make_request("POST"),
                    pers_a,
                    db,
                )
                raise AssertionError("Expected 403 when CNS-01 consent is revoked")
            except HTTPException as exc:
                assert exc.status_code == 403

            # Re-grant consent and submit an urgent check-in -> succeeds & logs audit
            update_consent("CNS-01", ConsentUpdatePayload(granted=True), _make_request("PATCH"), pers_a, db)
            urg = submit_checkin(
                WellnessCheckInPayload(
                    id="CHK-PERSIST-01",
                    date=date(2026, 12, 1),
                    sleepQuality=1,
                    physicalFatigue=5,
                    workloadManageability=1,
                    recoverySatisfaction=1,
                    voluntaryNote="Requesting confidential welfare support",
                    urgentSupportRequested=True,
                    consentVerified=True,
                ),
                _make_request("POST"),
                pers_a,
                db,
            )
            assert urg["ok"] is True and urg["safety_pathway_triggered"] is True

            # Verify sensitive wellness notes are NEVER written into audit_events
            audit_rows = list_audit_logs(admin_user, db)
            assert len(audit_rows) >= 5
            assert all("confidential welfare support" not in str(row).lower() for row in audit_rows)

        # 7. Simulate backend restart (dispose engine & reconnect to disk DB) -> verify persistence
        engine.dispose()
        engine2, SessionLocal2 = _create_isolated_session_factory(db_file)
        try:
            with SessionLocal2() as db2:
                persisted_case = db2.scalar(select(ReviewCase).where(ReviewCase.case_code == "REV-2026-0418"))
                assert persisted_case is not None and persisted_case.status == "Modified"
                persisted_chk = db2.scalar(
                    select(WellnessCheckIn).where(WellnessCheckIn.checkin_code == "CHK-PERSIST-01")
                )
                assert persisted_chk is not None
                persisted_audits = db2.scalars(select(AuditEvent)).all()
                assert len(persisted_audits) >= 5
        finally:
            engine2.dispose()


def test_security_and_persistence_suite():
    run_all_tests()


if __name__ == "__main__":
    run_all_tests()
    print("ALL_SECURITY_AND_PERSISTENCE_TESTS_PASSED")
