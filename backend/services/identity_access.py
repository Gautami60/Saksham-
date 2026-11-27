"""Service 1: Identity & Access Service (RBAC / ABAC / Session)."""

from fastapi import APIRouter
from backend.shared.store import IDENTITY_ROLES

router = APIRouter()


@router.get("/roles")
def list_roles():
    return {"roles": IDENTITY_ROLES}


@router.get("/session/{role}")
def get_role_session(role: str):
    meta = IDENTITY_ROLES.get(role)
    if not meta:
        return {"authorized": False, "error": "Unknown role"}
    return {"authorized": True, "role": role, **meta}

