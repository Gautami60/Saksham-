"""Real Data Quality & Provenance Engine calculated from persisted DB records.

Never substitutes hardcoded percentages or treats missing observations as zero.
"""

from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from core.thresholds import DEFAULT_THRESHOLDS
from db.models import DataSource, DutyRecord, IngestionBatch, WellnessCheckIn


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


def compute_source_quality_metrics(db: Session, source: DataSource) -> dict[str, Any]:
    """Calculate completeness, freshness, validity, duplicate rate & reliability from ingestion logs."""
    batches = db.scalars(
        select(IngestionBatch)
        .where(IngestionBatch.source_id == source.id)
        .order_by(IngestionBatch.completed_at.desc())
    ).all()

    last_success = next((b for b in batches if b.status in {"completed", "partial"} and b.accepted_records > 0), None)
    total_submitted = sum(b.total_records for b in batches)
    total_accepted = sum(b.accepted_records for b in batches)
    total_rejected = sum(b.rejected_records for b in batches)
    total_duplicates = sum(b.duplicate_records for b in batches)

    validity_pct: float | None = None
    duplicate_rate_pct: float | None = None
    reliability_pct: float | None = None

    if total_submitted > 0:
        non_dup = total_submitted - total_duplicates
        validity_pct = round((total_accepted / non_dup) * 100.0, 1) if non_dup > 0 else None
        duplicate_rate_pct = round((total_duplicates / total_submitted) * 100.0, 1)
        reliability_pct = round((total_accepted / total_submitted) * 100.0, 1)

    freshness_hours: float | None = None
    if last_success is not None:
        completed = _as_utc(last_success.completed_at)
        if completed is not None:
            freshness_hours = round(max(0.0, (_utcnow() - completed).total_seconds() / 3600.0), 2)

    coverage_starts = [b.coverage_start for b in batches if b.coverage_start is not None]
    coverage_ends = [b.coverage_end for b in batches if b.coverage_end is not None]
    coverage_start = min(coverage_starts).isoformat() if coverage_starts else None
    coverage_end = max(coverage_ends).isoformat() if coverage_ends else None

    # Determine explicit field state (never claim Observed when no records exist)
    if not source.is_external_connected and source.adapter_type == "future_connector":
        field_state = "Not applicable"
        quality_status = "Adapter Not Connected"
    elif total_submitted == 0:
        # Check if seeded duty records exist for this source
        linked_count = db.scalar(
            select(func.count(DutyRecord.id)).where(DutyRecord.source_id == source.id)
        ) or 0
        if linked_count > 0:
            field_state = "Observed"
            quality_status = "Seeded / Direct"
        else:
            field_state = "Missing"
            quality_status = "No Observations"
    elif freshness_hours is not None and freshness_hours > source.expected_freshness_hours:
        field_state = "Stale"
        quality_status = "Stale"
    elif validity_pct is not None and validity_pct < 80.0:
        field_state = "Invalid"
        quality_status = "Degraded Validity"
    else:
        field_state = "Observed"
        quality_status = "Adequate"

    return {
        "sourceCode": source.source_code,
        "name": source.name,
        "category": source.category,
        "adapterType": source.adapter_type,
        "connectionStatus": source.connection_status,
        "isExternalConnected": source.is_external_connected,
        "expectedFreshnessHours": source.expected_freshness_hours,
        "totalBatches": len(batches),
        "totalSubmittedRecords": total_submitted,
        "acceptedRecords": total_accepted,
        "rejectedRecords": total_rejected,
        "duplicateRecords": total_duplicates,
        "missingRecords": max(0, total_submitted - total_accepted - total_rejected - total_duplicates),
        "validityPct": validity_pct,
        "duplicateRatePct": duplicate_rate_pct,
        "sourceReliabilityPct": reliability_pct,
        "freshnessHours": freshness_hours,
        "lastSuccessfulIngestion": last_success.completed_at.isoformat() if last_success else None,
        "coveragePeriod": (
            {"start": coverage_start, "end": coverage_end} if coverage_start and coverage_end else None
        ),
        "fieldState": field_state,
        "qualityStatus": quality_status,
    }


def compute_dataset_quality_overview(db: Session) -> dict[str, Any]:
    """Compute live dataset-level quality summary across all registered sources and tables."""
    sources = db.scalars(select(DataSource).order_by(DataSource.source_code.asc())).all()
    source_metrics = [compute_source_quality_metrics(db, s) for s in sources]

    duty_count = db.scalar(select(func.count(DutyRecord.id))) or 0
    latest_duty_date: date | None = db.scalar(select(func.max(DutyRecord.duty_date)))
    earliest_duty_date: date | None = db.scalar(select(func.min(DutyRecord.duty_date)))

    wellness_count = db.scalar(select(func.count(WellnessCheckIn.id))) or 0
    latest_wellness_date: date | None = db.scalar(select(func.max(WellnessCheckIn.checkin_date)))

    # Duty completeness: proportion of records with non-null deployment_category & unit_assignment
    complete_duty = db.scalar(
        select(func.count(DutyRecord.id)).where(
            DutyRecord.duration_hours.is_not(None),
            DutyRecord.rest_hours_after.is_not(None),
        )
    ) or 0
    duty_completeness_pct = round((complete_duty / duty_count) * 100.0, 1) if duty_count > 0 else None

    duty_freshness_days: int | None = None
    duty_field_state = "Missing"
    if latest_duty_date is not None:
        duty_freshness_days = max(0, (_utcnow().date() - latest_duty_date).days)
        duty_field_state = (
            "Stale"
            if duty_freshness_days * 24 > DEFAULT_THRESHOLDS.max_duty_staleness_hours
            else "Observed"
        )

    wellness_freshness_days: int | None = None
    wellness_field_state = "Missing"
    if latest_wellness_date is not None:
        wellness_freshness_days = max(0, (_utcnow().date() - latest_wellness_date).days)
        wellness_field_state = (
            "Stale"
            if wellness_freshness_days * 24 > DEFAULT_THRESHOLDS.max_wellness_staleness_hours
            else "Observed"
        )

    return {
        "calculatedAt": _utcnow().isoformat(),
        "datasets": {
            "dutyRecords": {
                "recordCount": duty_count,
                "completenessPct": duty_completeness_pct,
                "coverageStart": earliest_duty_date.isoformat() if earliest_duty_date else None,
                "coverageEnd": latest_duty_date.isoformat() if latest_duty_date else None,
                "freshnessDays": duty_freshness_days,
                "fieldState": duty_field_state,
            },
            "wellnessCheckins": {
                "recordCount": wellness_count,
                "latestDate": latest_wellness_date.isoformat() if latest_wellness_date else None,
                "freshnessDays": wellness_freshness_days,
                "fieldState": wellness_field_state,
            },
        },
        "sources": source_metrics,
        "thresholds": {
            "maxDutyStalenessHours": DEFAULT_THRESHOLDS.max_duty_staleness_hours,
            "maxWellnessStalenessHours": DEFAULT_THRESHOLDS.max_wellness_staleness_hours,
        },
    }
