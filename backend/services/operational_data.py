"""Service 3: Operational Data Service (HRMS, duty, deployment, training)."""

from fastapi import APIRouter
from backend.shared.store import DATA_SOURCES_STORE, OPERATIONAL_LOAD_TREND

router = APIRouter()


@router.get("/load-trend")
def get_operational_load_trend():
    return OPERATIONAL_LOAD_TREND


@router.get("/sources")
def get_data_sources():
    return DATA_SOURCES_STORE

