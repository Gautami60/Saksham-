"""Service 1: Identity & Access Service (verified login, logout, session check)."""

from __future__ import annotations

import threading
import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from config import get_settings
from core.security import (
    create_user_session,
    get_auth_provider,
    get_client_ip,
    get_current_user,
    record_audit_event,
    revoke_request_session,
)
from core.serializers import serialize_user
from db.models import User
from db.session import get_db

router = APIRouter()

_login_attempts_lock = threading.Lock()
_login_attempts: dict[str, deque[float]] = defaultdict(deque)


def _enforce_login_rate_limit(client_ip: str | None) -> None:
    settings = get_settings()
    key = client_ip or "unknown"
    now = time.monotonic()
    window = settings.login_rate_limit_window_seconds
    limit = settings.login_rate_limit_max
    with _login_attempts_lock:
        bucket = _login_attempts[key]
        while bucket and now - bucket[0] > window:
            bucket.popleft()
        if len(bucket) >= limit:
            retry_after = max(1, int(window - (now - bucket[0])))
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many login attempts. Please retry later.",
                headers={"Retry-After": str(retry_after)},
            )
        bucket.append(now)


def _reset_login_rate_limits() -> None:
    with _login_attempts_lock:
        _login_attempts.clear()


class LoginPayload(BaseModel):
    username: str = Field(..., min_length=1, max_length=80)
    password: str = Field(..., min_length=1, max_length=256)


@router.post("/login")
def login(payload: LoginPayload, request: Request, response: Response, db: Session = Depends(get_db)):
    settings = get_settings()
    client_ip = get_client_ip(request)
    _enforce_login_rate_limit(client_ip)
    provider = get_auth_provider()
    user = provider.authenticate(db, payload.username, payload.password)
    if not user:
        record_audit_event(
            db,
            actor=None,
            action="LOGIN_FAILED",
            target_resource=f"USER:{payload.username[:40]}",
            purpose_code="AUTHENTICATION",
            outcome="Denied (Invalid Credentials)",
            client_ip=client_ip,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials.",
        )

    raw_session_token, raw_csrf_token, db_session = create_user_session(
        db,
        user,
        client_ip=client_ip,
        user_agent=request.headers.get("user-agent"),
    )

    response.set_cookie(
        key=settings.session_cookie_name,
        value=raw_session_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        max_age=settings.session_ttl_hours * 3600,
        path="/",
    )
    # Readable double-submit CSRF token cookie paired with hashed token in identity.sessions
    response.set_cookie(
        key=settings.csrf_cookie_name,
        value=raw_csrf_token,
        httponly=False,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        max_age=settings.session_ttl_hours * 3600,
        path="/",
    )

    record_audit_event(
        db,
        actor=user,
        action="LOGIN_SUCCEEDED",
        target_resource=f"SESSION:{db_session.id}",
        purpose_code="AUTHENTICATION",
        outcome="Authorized",
        client_ip=client_ip,
    )

    return {
        "authenticated": True,
        "user": serialize_user(user),
        "csrfToken": raw_csrf_token,
        "expiresAt": db_session.expires_at.isoformat(),
    }


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    revoke_request_session(request, db)
    response.delete_cookie(key=settings.session_cookie_name, path="/")
    response.delete_cookie(key=settings.csrf_cookie_name, path="/")
    record_audit_event(
        db,
        actor=current_user,
        action="LOGOUT",
        target_resource=f"USER:{current_user.actor_code}",
        purpose_code="AUTHENTICATION",
        outcome="Authorized",
        client_ip=get_client_ip(request),
    )
    return {"ok": True}


@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    return {
        "authenticated": True,
        "user": serialize_user(current_user),
    }
