"""Service 8: Human Review Service (Human-in-the-loop accept/modify/reject workflow)."""

from datetime import datetime, timezone
from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel
from backend.shared.store import HUMAN_REVIEW_STORE, record_audit_event

router = APIRouter()


class CaseDecisionPayload(BaseModel):
    status: str
    decisionReason: str
    followUpDate: str
    observedOutcome: str | None = None


@router.get("/cases")
def list_cases():
    return HUMAN_REVIEW_STORE


@router.post("/cases/{case_id}/decision")
def decide_case(case_id: str, payload: CaseDecisionPayload, x_saksham_role: str = Header(default="welfare_officer")):
    if x_saksham_role not in {"welfare_officer", "clinical_professional"}:
        raise HTTPException(status_code=403, detail="Only authorized Welfare or Clinical roles may record decisions.")
    for case in HUMAN_REVIEW_STORE:
        if case["caseId"] == case_id:
            case["status"] = payload.status
            case["decisionReason"] = payload.decisionReason
            case["followUpDate"] = payload.followUpDate
            if payload.observedOutcome is not None:
                case["observedOutcome"] = payload.observedOutcome
            case["welfareOutput"]["humanReviewStatus"] = payload.status
            case["updatedAt"] = datetime.now(timezone.utc).isoformat()
            record_audit_event(
                x_saksham_role,
                f"HUMAN_REVIEW_{payload.status.upper().replace(' ', '_')}",
                case_id,
                "WELFARE_DECISION_LOG",
                "Authorized",
            )
            return {"ok": True, "case": case}
    raise HTTPException(status_code=404, detail="Case not found")

