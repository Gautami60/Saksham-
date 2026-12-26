"""Tests for Task 05: production config validation, login rate limiting, and health non-disclosure."""

from __future__ import annotations

import sys
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException

BACKEND_DIR = str(Path(__file__).resolve().parent.parent)
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from config import Settings, validate_runtime_settings
from main import gateway_health, gateway_readiness
from services.identity_access import _enforce_login_rate_limit, _reset_login_rate_limits


def run_task05_tests() -> None:
    # 1. Production config rejects unsafe settings
    unsafe = Settings()
    unsafe.env = "production"
    unsafe.database_url = ""
    unsafe.cookie_secure = False
    unsafe.allow_demo_seed = True
    unsafe.cors_allow_origins = ["*"]
    try:
        validate_runtime_settings(unsafe)
        raise AssertionError("Expected RuntimeError for unsafe production config")
    except RuntimeError as exc:
        msg = str(exc)
        assert "DATABASE_URL" in msg
        assert "COOKIE_SECURE" in msg
        assert "ALLOW_DEMO_SEED" in msg
        assert "CORS_ALLOW_ORIGINS" in msg or "Unsafe production CORS" in msg

    # Valid production config passes
    safe = Settings()
    safe.env = "production"
    safe.database_url = "postgresql+psycopg://app:secret@db.internal:5432/saksham"
    safe.cookie_secure = True
    safe.allow_demo_seed = False
    safe.cors_allow_origins = ["https://saksham.example.org"]
    validate_runtime_settings(safe)

    # 2. Liveness health check exposes no env, DSN, or secrets
    health = gateway_health()
    assert health["status"] == "healthy"
    assert "env" not in health
    assert "database_url" not in str(health).lower()

    # 3. Readiness probe returns 503 without leaking DSN when DB is unreachable, and 200 dict when ready
    with patch("main.check_database_ready", return_value=False):
        ready = gateway_readiness()
        assert ready.status_code == 503
        assert b"postgresql" not in ready.body.lower()
    with patch("main.check_database_ready", return_value=True):
        assert gateway_readiness() == {"status": "ready", "database": "reachable"}

    # 3b. Cloud PostgreSQL URL normalization preserves query params (e.g. sslmode=require)
    from db.session import _normalize_database_url

    assert (
        _normalize_database_url("postgres://u:p@host.neon.tech/db?sslmode=require")
        == "postgresql+psycopg://u:p@host.neon.tech/db?sslmode=require"
    )
    assert (
        _normalize_database_url("postgresql://u:p@db.supabase.co:5432/postgres?sslmode=require")
        == "postgresql+psycopg://u:p@db.supabase.co:5432/postgres?sslmode=require"
    )
    assert (
        _normalize_database_url("postgresql+psycopg://u:p@127.0.0.1:5432/saksham")
        == "postgresql+psycopg://u:p@127.0.0.1:5432/saksham"
    )

    # 4. Login sliding-window rate limiter enforces 429
    _reset_login_rate_limits()
    from config import get_settings

    limit = get_settings().login_rate_limit_max
    for _ in range(limit):
        _enforce_login_rate_limit("203.0.113.10")
    try:
        _enforce_login_rate_limit("203.0.113.10")
        raise AssertionError("Expected 429 after exceeding login rate limit")
    except HTTPException as exc:
        assert exc.status_code == 429
        assert "Retry-After" in (exc.headers or {})
    _reset_login_rate_limits()


if __name__ == "__main__":
    run_task05_tests()
    print("ALL_TASK05_SECURITY_HARDENING_TESTS_PASSED")
