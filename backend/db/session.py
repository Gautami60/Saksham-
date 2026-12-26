"""SQLAlchemy 2.x engine with connection timeouts, pooling, and clean shutdown."""

from __future__ import annotations

import logging
from collections.abc import Generator
from functools import lru_cache

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from config import get_settings

logger = logging.getLogger("saksham.db")


def _normalize_database_url(url: str) -> str:
    cleaned = (url or "").strip()
    if not cleaned:
        raise RuntimeError(
            "DATABASE_URL is not configured. Set DATABASE_URL in your environment or .env file."
        )
    if cleaned.startswith("postgres://"):
        return "postgresql+psycopg://" + cleaned[len("postgres://") :]
    if cleaned.startswith("postgresql://"):
        return "postgresql+psycopg://" + cleaned[len("postgresql://") :]
    return cleaned


@lru_cache(maxsize=1)
def get_engine() -> Engine:
    settings = get_settings()
    db_url = _normalize_database_url(settings.database_url)
    kwargs: dict = {
        "pool_pre_ping": True,
        "future": True,
    }
    if db_url.startswith("postgresql"):
        kwargs["pool_size"] = settings.db_pool_size
        kwargs["max_overflow"] = settings.db_max_overflow
        kwargs["connect_args"] = {"connect_timeout": settings.db_connect_timeout_seconds}
    return create_engine(db_url, **kwargs)


@lru_cache(maxsize=1)
def get_session_factory() -> sessionmaker[Session]:
    return sessionmaker(
        bind=get_engine(),
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
        class_=Session,
    )


def get_db() -> Generator[Session, None, None]:
    session = get_session_factory()()
    try:
        yield session
    finally:
        session.close()


def check_database_ready() -> bool:
    """Execute lightweight readiness probe without leaking credentials or DSN."""
    try:
        with get_engine().connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    except Exception as exc:
        logger.error("Database readiness check failed: %s", type(exc).__name__)
        return False


def dispose_engine() -> None:
    if get_engine.cache_info().currsize > 0:
        get_engine().dispose()
    get_session_factory.cache_clear()
    get_engine.cache_clear()


def reset_engine_cache() -> None:
    """Alias for test teardown / switching DATABASE_URL."""
    dispose_engine()
