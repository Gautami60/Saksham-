"""Service 4: Wellness Service (Voluntary check-ins & deterministic safety pathway)."""

from fastapi import APIRouter
from pydantic import BaseModel
from backend.shared.store import NOTIFICATIONS_STORE, WELLNESS_STORE, record_audit_event

router = APIRouter()


class WellnessCheckInPayload(BaseModel):
    id: str
    date: str
    sleepQuality: int
    physicalFatigue: int
    workloadManageability: int
    recoverySatisfaction: int
    voluntaryNote: str = ""
    urgentSupportRequested: bool = False
    consentVerified: bool = True
    syncStatus: str = "Synced"


@router.get("/checkins")
def list_checkins():
    return WELLNESS_STORE


@router.post("/checkins")
def submit_checkin(payload: WellnessCheckInPayload):
    if not payload.consentVerified:
        return {"ok": False, "reason": "Voluntary consent required"}
    record = payload.model_dump()
    WELLNESS_STORE.insert(0, record)
    if payload.urgentSupportRequested:
        NOTIFICATIONS_STORE.insert(
            0,
            {
                "id": f"NTF-URG-{len(NOTIFICATIONS_STORE) + 1}",
                "title": "Deterministic Safety Pathway Activated",
                "detail": "Explicit urgent support request received; immediate human responder notified.",
                "severity": "priority",
                "timestamp": "Just now",
                "targetModule": "human-review",
                "unread": True,
                "visibleTo": ["welfare_officer", "clinical_professional"],
            },
        )
        record_audit_event("personnel", "URGENT_SAFETY_PATHWAY_TRIGGERED", payload.id, "SAFETY_CHARTER_USC01", "Authorized")
    else:
        record_audit_event("personnel", "VOLUNTARY_WELLNESS_CHECKIN", payload.id, "SELF_WELFARE_CONSENTED", "Authorized")
    return {"ok": True, "safety_pathway_triggered": payload.urgentSupportRequested}

