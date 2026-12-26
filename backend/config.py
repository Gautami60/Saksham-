"""Explicit environment-driven configuration with strict production validation."""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path
from dotenv import load_dotenv

_REPO_ROOT = Path(__file__).resolve().parent.parent
_ENV_PATH = _REPO_ROOT / ".env"
if not os.getenv("VERCEL") and _ENV_PATH.exists():
    load_dotenv(_ENV_PATH)


def _parse_bool(value: str | None, default: bool = False) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _parse_origins(raw: str | None) -> list[str]:
    origins: list[str] = []
    if raw:
        for item in raw.split(","):
            cleaned = item.strip().strip('"').strip("'").rstrip("/")
            if cleaned:
                origins.append(cleaned)
    for env_url in (os.getenv("VERCEL_URL"), os.getenv("VERCEL_BRANCH_URL")):
        if env_url:
            origins.append(f"https://{env_url.strip().rstrip('/')}")
    return list(dict.fromkeys(origins))


class Settings:
    def __init__(self) -> None:
        self.env: str = os.getenv("ENV", "development").strip().lower()
        self.allow_demo_seed: bool = _parse_bool(os.getenv("ALLOW_DEMO_SEED"), default=False)
        self.database_url: str = os.getenv("DATABASE_URL", "").strip()
        # Optional separate least-privilege migration credential
        self.migration_database_url: str = os.getenv("MIGRATION_DATABASE_URL", "").strip() or self.database_url
        self.db_pool_size: int = max(1, int(os.getenv("DB_POOL_SIZE", "5")))
        self.db_max_overflow: int = max(0, int(os.getenv("DB_MAX_OVERFLOW", "10")))
        self.db_connect_timeout_seconds: int = max(1, int(os.getenv("DB_CONNECT_TIMEOUT_SECONDS", "5")))
        self.session_cookie_name: str = os.getenv("SESSION_COOKIE_NAME", "saksham_session").strip()
        self.csrf_cookie_name: str = os.getenv("CSRF_COOKIE_NAME", "saksham_csrf").strip()
        self.session_ttl_hours: int = max(1, int(os.getenv("SESSION_TTL_HOURS", "8")))
        self.cookie_secure: bool = _parse_bool(
            os.getenv("COOKIE_SECURE"),
            default=(self.env == "production"),
        )
        self.cookie_samesite: str = os.getenv("COOKIE_SAMESITE", "lax").strip().lower()
        if self.cookie_samesite not in {"lax", "strict", "none"}:
            self.cookie_samesite = "lax"
        self.cors_allow_origins: list[str] = _parse_origins(
            os.getenv("CORS_ALLOW_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
        )
        self.min_cohort_aggregation_size: int = max(5, int(os.getenv("MIN_COHORT_AGGREGATION_SIZE", "15")))
        self.login_rate_limit_max: int = max(1, int(os.getenv("LOGIN_RATE_LIMIT_MAX", "10")))
        self.login_rate_limit_window_seconds: int = max(10, int(os.getenv("LOGIN_RATE_LIMIT_WINDOW_SECONDS", "60")))

    @property
    def is_production(self) -> bool:
        return self.env == "production"


def collect_runtime_issues(settings: Settings) -> list[str]:
    """Return safe, non-disclosing rule codes for invalid production settings."""
    if not settings.is_production:
        return []

    issues: list[str] = []
    if not settings.database_url:
        issues.append("database_url_missing")
    if not settings.cookie_secure:
        issues.append("cookie_secure_not_true")
    if settings.allow_demo_seed:
        issues.append("allow_demo_seed_true")
    if not settings.cors_allow_origins:
        issues.append("cors_origins_empty")
    for origin in settings.cors_allow_origins:
        if origin == "*" or "localhost" in origin or "127.0.0.1" in origin:
            if "cors_wildcard_or_localhost" not in issues:
                issues.append("cors_wildcard_or_localhost")
    return issues


def validate_runtime_settings(settings: Settings) -> None:
    """Fail safely when unsafe or missing settings are used in production."""
    if not settings.is_production:
        return

    errors: list[str] = []
    if not settings.database_url:
        errors.append("DATABASE_URL must be set in production.")
    if not settings.cookie_secure:
        errors.append("COOKIE_SECURE must be true in production (HTTPS required).")
    if settings.allow_demo_seed:
        errors.append("ALLOW_DEMO_SEED must be false in production.")
    if not settings.cors_allow_origins:
        errors.append("CORS_ALLOW_ORIGINS must explicitly list trusted origins in production.")
    for origin in settings.cors_allow_origins:
        if origin == "*" or "localhost" in origin or "127.0.0.1" in origin:
            errors.append(f"Unsafe production CORS origin rejected: {origin}")

    if errors:
        raise RuntimeError("Production configuration validation failed: " + " | ".join(errors))


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
