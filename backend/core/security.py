"""Verified server-side authentication, revocable opaque sessions, CSRF, and RBAC/ABAC."""

from __future__ import annotations

import hashlib
import hmac
import secrets
import uuid
from abc import ABC, abstractmethod
from datetime import datetime, timedelta, timezone
from typing import Callable

import bcrypt
from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from config import get_settings
from db.models import AuditEvent, Personnel, ReviewCase, User, UserSession
from db.session import get_db


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def hash_password(raw_password: str) -> str:
    return bcrypt.hashpw(raw_password.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode("utf-8")


def verify_password(raw_password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(raw_password.encode("utf-8"), password_hash.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def generate_opaque_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def get_client_ip(request: Request) -> str | None:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()[:64]
    if request.client:
        return request.client.host[:64]
    return None


def record_audit_event(
    db: Session,
    *,
    actor: User | None,
    action: str,
    target_resource: str,
    purpose_code: str,
    outcome: str,
    client_ip: str | None = None,
    actor_role_fallback: str = "Unauthenticated",
    actor_code_fallback: str = "ANON",
) -> AuditEvent:
    """Append an immutable audit record tied to the verified actor (no sensitive payloads)."""
    event = AuditEvent(
        id=uuid.uuid4(),
        event_code=f"AUD-{uuid.uuid4().hex[:12].upper()}",
        actor_user_id=actor.id if actor else None,
        actor_role=actor.role if actor else actor_role_fallback,
        actor_code=actor.actor_code if actor else actor_code_fallback,
        action=action[:120],
        target_resource=target_resource[:120],
        purpose_code=purpose_code[:80],
        outcome=outcome[:60],
        client_ip=client_ip[:64] if client_ip else None,
        created_at=utcnow(),
    )
    db.add(event)
    db.commit()
    return event


# ---------------------------------------------------------------------------
# AuthProvider interface (ready for future organizational SSO / OIDC adapter)
# ---------------------------------------------------------------------------


class AuthProvider(ABC):
    @abstractmethod
    def authenticate(self, db: Session, username: str, password: str) -> User | None:
        """Verify credentials and return the active User or None."""


class LocalDemoAuthProvider(AuthProvider):
    """Local bcrypt-backed provider for isolated synthetic exhibition accounts."""

    def authenticate(self, db: Session, username: str, password: str) -> User | None:
        cleaned_username = username.strip()
        if not cleaned_username or not password:
            return None
        user = db.scalar(select(User).where(User.username == cleaned_username, User.is_active.is_(True)))
        if not user:
            return None
        if not verify_password(password, user.password_hash):
            return None
        return user


def get_auth_provider() -> AuthProvider:
    return LocalDemoAuthProvider()


# ---------------------------------------------------------------------------
# Opaque database-backed session lifecycle
# ---------------------------------------------------------------------------


def create_user_session(
    db: Session,
    user: User,
    *,
    client_ip: str | None = None,
    user_agent: str | None = None,
) -> tuple[str, str, UserSession]:
    """Create a revocable DB-backed session storing only SHA-256 token hashes."""
    settings = get_settings()
    raw_session_token = generate_opaque_token()
    raw_csrf_token = generate_opaque_token()
    expires_at = utcnow() + timedelta(hours=settings.session_ttl_hours)

    db_session = UserSession(
        id=uuid.uuid4(),
        user_id=user.id,
        token_hash=hash_token(raw_session_token),
        csrf_token_hash=hash_token(raw_csrf_token),
        expires_at=expires_at,
        revoked_at=None,
        created_at=utcnow(),
        client_ip=client_ip[:64] if client_ip else None,
        user_agent=user_agent[:255] if user_agent else None,
    )
    db.add(db_session)
    db.commit()
    db.refresh(db_session)
    return raw_session_token, raw_csrf_token, db_session


def _extract_raw_session_token(request: Request) -> tuple[str | None, bool]:
    """Return (token, came_from_cookie)."""
    settings = get_settings()
    cookie_token = request.cookies.get(settings.session_cookie_name)
    if cookie_token:
        return cookie_token, True
    auth_header = request.headers.get("authorization", "")
    if auth_header.lower().startswith("bearer "):
        bearer = auth_header[7:].strip()
        if bearer:
            return bearer, False
    return None, False


def _resolve_active_session(request: Request, db: Session) -> tuple[UserSession, User, bool]:
    raw_token, from_cookie = _extract_raw_session_token(request)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )

    token_digest = hash_token(raw_token)
    db_session = db.scalar(select(UserSession).where(UserSession.token_hash == token_digest))
    if not db_session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid session token.",
        )

    if db_session.revoked_at is not None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has been revoked.",
        )

    expires_at = db_session.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at <= utcnow():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has expired.",
        )

    user = db.get(User, db_session.user_id)
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account is inactive or unavailable.",
        )

    return db_session, user, from_cookie


def revoke_request_session(request: Request, db: Session) -> User | None:
    raw_token, _ = _extract_raw_session_token(request)
    if not raw_token:
        return None
    db_session = db.scalar(select(UserSession).where(UserSession.token_hash == hash_token(raw_token)))
    if not db_session:
        return None
    if db_session.revoked_at is None:
        db_session.revoked_at = utcnow()
        db.commit()
    return db.get(User, db_session.user_id)


# ---------------------------------------------------------------------------
# Reusable FastAPI authorization dependencies (deny-by-default)
# ---------------------------------------------------------------------------


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    db_session, user, from_cookie = _resolve_active_session(request, db)

    # Enforce double-submit CSRF verification for cookie-authenticated mutations
    if from_cookie and request.method.upper() in {"POST", "PUT", "PATCH", "DELETE"}:
        csrf_header = request.headers.get("x-csrf-token", "")
        if not csrf_header or not hmac.compare_digest(hash_token(csrf_header), db_session.csrf_token_hash):
            record_audit_event(
                db,
                actor=user,
                action="CSRF_VALIDATION_FAILED",
                target_resource=request.url.path,
                purpose_code="SECURITY_ENFORCEMENT",
                outcome="Denied (CSRF)",
                client_ip=get_client_ip(request),
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Invalid or missing CSRF token.",
            )

    return user


def require_roles(*allowed_roles: str) -> Callable[..., User]:
    allowed_set = frozenset(allowed_roles)

    def _dependency(request: Request, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> User:
        if current_user.role not in allowed_set:
            record_audit_event(
                db,
                actor=current_user,
                action="ACCESS_DENIED_ROLE_POLICY",
                target_resource=request.url.path,
                purpose_code="ABAC_ENFORCEMENT",
                outcome="Denied (ABAC Policy)",
                client_ip=get_client_ip(request),
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions for this resource.",
            )
        return current_user

    return _dependency


def assert_can_access_personnel(user: User, personnel: Personnel, request: Request, db: Session) -> None:
    """Resource-level ABAC check preventing IDOR on personnel records."""
    if user.role == "personnel" and user.personnel_id == personnel.id:
        return
    if user.role == "welfare_officer" and personnel.assigned_officer_id == user.id:
        return
    if user.role == "clinical_professional":
        referred = db.scalar(
            select(ReviewCase.id).where(
                ReviewCase.personnel_id == personnel.id,
                ReviewCase.clinical_assignee_id == user.id,
                ReviewCase.recommended_level >= 3,
            )
        )
        if referred is not None:
            return

    record_audit_event(
        db,
        actor=user,
        action="ATTEMPT_UNAUTHORIZED_PERSONNEL_ACCESS",
        target_resource=personnel.pseudonym_id,
        purpose_code="IDOR_PROTECTION",
        outcome="Denied (ABAC Policy)",
        client_ip=get_client_ip(request),
    )
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Access denied to this personnel record.",
    )


def assert_can_access_case(user: User, case: ReviewCase, request: Request, db: Session) -> None:
    """Resource-level ABAC check ensuring officers/clinicians only view assigned cases."""
    if user.role == "welfare_officer" and case.assigned_officer_id == user.id:
        return
    if (
        user.role == "clinical_professional"
        and case.clinical_assignee_id == user.id
        and case.recommended_level >= 3
    ):
        return

    record_audit_event(
        db,
        actor=user,
        action="ATTEMPT_UNAUTHORIZED_CASE_ACCESS",
        target_resource=case.case_code,
        purpose_code="IDOR_PROTECTION",
        outcome="Denied (ABAC Policy)",
        client_ip=get_client_ip(request),
    )
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Access denied to this review case.",
    )
