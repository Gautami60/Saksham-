"""Service 2: Personnel Service (Pseudonymous profiles & ABAC enforcement)."""

from fastapi import APIRouter, Header, HTTPException, Query
from backend.shared.store import IDENTITY_ROLES, PERSONNEL_STORE, record_audit_event

router = APIRouter()


@router.get("")
def list_personnel(
    role: str = Query("welfare_officer"),
    x_saksham_role: str | None = Header(default=None),
):
    effective_role = x_saksham_role or role
    role_meta = IDENTITY_ROLES.get(effective_role, {})
    if not role_meta.get("can_read_individual_welfare", False):
        record_audit_event(
            effective_role,
            "ATTEMPT_INDIVIDUAL_WELLNESS_READ",
            "PERSONNEL_DIRECTORY",
            "ABAC_ENFORCEMENT",
            "Denied (ABAC Policy)",
        )
        raise HTTPException(
            status_code=403,
            detail="ABAC Policy Denial: Role is restricted to aggregate organizational data.",
        )
    record_audit_event(effective_role, "READ_PERSONNEL_DIRECTORY", "PSEUDONYMOUS_LIST", "WELFARE_OVERSIGHT", "Authorized")
    return PERSONNEL_STORE

