"""SAKSHAM API Gateway — Unified REST ingress for modular domain services."""

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
import uuid

from backend.services.identity_access import router as identity_router
from backend.services.personnel import router as personnel_router
from backend.services.operational_data import router as operational_router
from backend.services.wellness import router as wellness_router
from backend.services.analytics_features import router as analytics_router
from backend.services.intelligence_inference import router as intelligence_router
from backend.services.intervention import router as intervention_router
from backend.services.human_review import router as human_review_router
from backend.services.organizational_intel import router as organizational_router
from backend.services.governance_audit import router as governance_router
from backend.services.notifications import router as notifications_router
from backend.services.device_integration import router as device_router

app = FastAPI(
    title="SAKSHAM — Personnel Resilience & Welfare Intelligence Gateway",
    version="1.0.0",
    description=(
        "Modular microservices API Gateway for SAKSHAM. Enforces ABAC privacy "
        "boundaries, pseudonymization, and human-in-the-loop review workflows."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def attach_gateway_correlation_headers(request: Request, call_next):
    request_id = request.headers.get("X-Correlation-ID", str(uuid.uuid4()))
    response = await call_next(request)
    response.headers["X-Correlation-ID"] = request_id
    response.headers["X-Saksham-Privacy-Mode"] = "ABAC-Enforced-Synthetic"
    return response


@app.get("/api/v1/health")
def gateway_health():
    return {
        "status": "healthy",
        "architecture": "modular-microservices-gateway",
        "mounted_services": 12,
        "synthetic_demo_mode": True,
    }


app.include_router(identity_router, prefix="/api/v1/identity", tags=["Identity & Access"])
app.include_router(personnel_router, prefix="/api/v1/personnel", tags=["Personnel"])
app.include_router(operational_router, prefix="/api/v1/operational", tags=["Operational Data"])
app.include_router(wellness_router, prefix="/api/v1/wellness", tags=["Wellness"])
app.include_router(analytics_router, prefix="/api/v1/analytics", tags=["Analytics & Features"])
app.include_router(intelligence_router, prefix="/api/v1/intelligence", tags=["Intelligence & Inference"])
app.include_router(intervention_router, prefix="/api/v1/interventions", tags=["Intervention"])
app.include_router(human_review_router, prefix="/api/v1/human-review", tags=["Human Review"])
app.include_router(organizational_router, prefix="/api/v1/organizational", tags=["Organizational Intelligence"])
app.include_router(governance_router, prefix="/api/v1/governance", tags=["Governance & Audit"])
app.include_router(notifications_router, prefix="/api/v1/notifications", tags=["Notifications"])
app.include_router(device_router, prefix="/api/v1/devices", tags=["Device Integration (P1)"])

