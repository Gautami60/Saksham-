"""Service 9: Organizational Intelligence Service (Privacy-threshold cohort aggregation)."""

from fastapi import APIRouter
from backend.shared.store import COHORT_HEATMAP_STORE

router = APIRouter()
MIN_COHORT_AGGREGATION_SIZE = 15


@router.get("/psychosocial-heatmap")
def get_cohort_heatmap():
    # Enforce re-identification safeguard: only cohorts with sampleSize >= 15 are returned
    return [c for c in COHORT_HEATMAP_STORE if c["sampleSize"] >= MIN_COHORT_AGGREGATION_SIZE]

