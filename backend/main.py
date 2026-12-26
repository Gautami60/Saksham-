"""SAKSHAM API Gateway — Modular monolith FastAPI application."""

from __future__ import annotations

import logging
import sys
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

_BACKEND_DIR = str(Path(__file__).resolve().parent)
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from config import collect_runtime_issues, get_settings
from db.session import check_database_ready, dispose_engine, get_last_db_error_type
from services.analytics_features import router as analytics_router
from services.device_integration import router as device_router
from services.governance_audit import router as governance_router
from services.human_review import router as human_review_router
from services.identity_access import router as identity_router
from services.intelligence_inference import router as intelligence_router
from services.intervention import router as intervention_router
from services.notifications import router as notifications_router
from services.operational_data import router as operational_router
from services.organizational_intel import router as organizational_router
from services.personnel import router as personnel_router
from services.wellness import router as wellness_router

logger = logging.getLogger("saksham.gateway")
settings = get_settings()
_startup_issues: list[str] = []


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global _startup_issues
    try:
        _startup_issues = collect_runtime_issues(settings)
        if _startup_issues:
            logger.error("Startup configuration issues detected: %s", ",".join(_startup_issues))
    except Exception as exc:
        _startup_issues = [f"startup_error:{type(exc).__name__}"]
        logger.error("Unexpected startup validation error: %s", type(exc).__name__)
    yield
    dispose_engine()


app = FastAPI(
    title="SAKSHAM — Personnel Resilience & Welfare Intelligence Gateway",
    version="2.0.0",
    lifespan=lifespan,
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None if settings.is_production else "/redoc",
)

_cors_origins = [o for o in settings.cors_allow_origins if o != "*"]
if settings.env == "development":
    for _dev_origin in ("http://127.0.0.1:3000", "http://localhost:3000"):
        if _dev_origin not in _cors_origins:
            _cors_origins.append(_dev_origin)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-CSRF-Token", "X-Correlation-ID"],
)


@app.middleware("http")
async def attach_security_and_correlation_headers(request: Request, call_next):
    request_id = request.headers.get("X-Correlation-ID", str(uuid.uuid4()))[:64]
    request.state.correlation_id = request_id
    if _startup_issues and request.url.path != "/api/v1/health":
        response = JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"detail": "Server configuration error.", "issues": list(_startup_issues)},
        )
    else:
        response = await call_next(request)
    response.headers["X-Correlation-ID"] = request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    if settings.cookie_secure:
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


@app.exception_handler(Exception)
async def safe_unhandled_exception_handler(request: Request, exc: Exception):
    correlation_id = getattr(request.state, "correlation_id", str(uuid.uuid4()))
    err_type = type(exc).__name__
    # Log only exception class + correlation ID — never request bodies or credentials
    logger.error("Unhandled error [%s] %s %s: %s", correlation_id, request.method, request.url.path, err_type)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "detail": "Internal server error.",
            "type": err_type,
            "correlationId": correlation_id,
        },
    )


@app.get("/api/v1/health")
def gateway_health():
    body: dict[str, object] = {
        "status": "healthy",
        "architecture": "modular-monolith",
        "mounted_services": 12,
    }
    if _startup_issues:
        body["startupIssues"] = list(_startup_issues)
    return body


@app.get("/api/v1/health/ready")
def gateway_readiness():
    if not check_database_ready():
        body: dict[str, str] = {"status": "unavailable", "database": "unreachable"}
        err_type = get_last_db_error_type()
        if err_type:
            body["type"] = err_type
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content=body,
        )
    return {"status": "ready", "database": "reachable"}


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
