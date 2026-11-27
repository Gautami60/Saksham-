"""Service 10: Governance & Audit Service (Consent ledger & immutable audit trail)."""

from fastapi import APIRouter
from backend.shared.store import AUDIT_STORE, CONSENT_STORE

router = APIRouter()


@router.get("/consents")
def list_consents():
    return CONSENT_STORE


@router.get("/audit-logs")
def list_audit_logs():
    return AUDIT_STORE

