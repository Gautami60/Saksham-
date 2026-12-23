"""Service 3: Operational Data Service — real validated ingestion, sources, and data quality."""

from __future__ import annotations

import csv
import io
import uuid
from datetime import date, datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import case, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from core.data_quality import compute_dataset_quality_overview, compute_source_quality_metrics
from core.security import get_client_ip, record_audit_event, require_roles
from db.models import DataProvenance, DataSource, DutyRecord, IngestionBatch, Personnel, User
from db.session import get_db

router = APIRouter()


class DataSourceCreatePayload(BaseModel):
    sourceCode: str = Field(..., min_length=3, max_length=48)
    name: str = Field(..., min_length=3, max_length=160)
    category: Literal["hrms", "duty_schedule", "training", "deployment", "voluntary_wellness", "csv_upload"]
    adapterType: Literal["csv_upload", "api_push", "future_connector"] = "csv_upload"
    expectedFreshnessHours: int = Field(default=24, ge=1, le=720)


class OperationalDutyInput(BaseModel):
    pseudonymId: str = Field(..., min_length=3, max_length=64)
    dutyDate: date
    shiftType: str = Field(..., min_length=2, max_length=40)
    durationHours: float = Field(..., gt=0, le=24)
    isNightDuty: bool = False
    restHoursAfter: float = Field(default=0.0, ge=0, le=72)
    trainingLoadLevel: Literal["Low", "Moderate", "High"] = "Moderate"
    deploymentCategory: str | None = Field(default=None, max_length=60)
    unitAssignment: str | None = Field(default=None, max_length=120)


class OperationalIngestPayload(BaseModel):
    sourceCode: str = Field(..., min_length=3, max_length=48)
    idempotencyKey: str = Field(..., min_length=4, max_length=128)
    records: list[OperationalDutyInput] = Field(..., min_length=1, max_length=500)


class CsvIngestPayload(BaseModel):
    sourceCode: str = Field(..., min_length=3, max_length=48)
    idempotencyKey: str = Field(..., min_length=4, max_length=128)
    csvContent: str = Field(..., min_length=1, max_length=200_000)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _process_ingestion_rows(
    db: Session,
    *,
    source: DataSource,
    idempotency_key: str,
    raw_rows: list[dict],
    adapter_type: str,
    actor: User,
    client_ip: str | None,
) -> dict:
    # Enforce batch-level idempotency with ownership check
    existing_batch = db.scalar(
        select(IngestionBatch).where(IngestionBatch.idempotency_key == idempotency_key)
    )
    if existing_batch:
        if existing_batch.submitted_by_user_id is not None and existing_batch.submitted_by_user_id != actor.id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Idempotency key conflicts with a batch submitted by another user.",
            )
        record_audit_event(
            db,
            actor=actor,
            action="INGESTION_DUPLICATE_BATCH_SKIPPED",
            target_resource=existing_batch.batch_code,
            purpose_code="OPERATIONAL_INGESTION",
            outcome="Duplicate (Idempotent)",
            client_ip=client_ip,
        )
        return {
            "batchCode": existing_batch.batch_code,
            "sourceCode": source.source_code,
            "status": "duplicate",
            "idempotentReplay": True,
            "totalRecords": existing_batch.total_records,
            "acceptedRecords": existing_batch.accepted_records,
            "rejectedRecords": existing_batch.rejected_records,
            "duplicateRecords": existing_batch.duplicate_records,
            "errors": existing_batch.error_summary,
        }

    batch = IngestionBatch(
        id=uuid.uuid4(),
        batch_code=f"ING-{uuid.uuid4().hex[:8].upper()}",
        source_id=source.id,
        idempotency_key=idempotency_key,
        submitted_by_user_id=actor.id,
        adapter_type=adapter_type,
        status="completed",
        total_records=len(raw_rows),
        started_at=_utcnow(),
    )
    db.add(batch)
    db.flush()

    accepted = 0
    rejected = 0
    duplicates = 0
    errors: list[dict] = []
    dates_seen: list[date] = []
    seen_in_batch: set[tuple[str, date, str]] = set()

    for idx, raw in enumerate(raw_rows, start=1):
        try:
            item = OperationalDutyInput.model_validate(raw)
        except ValidationError as exc:
            rejected += 1
            errors.append({"row": idx, "reason": f"Schema validation failed: {exc.errors()[0]['msg']}"})
            continue

        person = db.scalar(select(Personnel).where(Personnel.pseudonym_id == item.pseudonymId))
        if not person:
            rejected += 1
            errors.append({"row": idx, "reason": f"Unknown personnel pseudonym: {item.pseudonymId}"})
            continue

        if item.dutyDate > _utcnow().date() + _timedelta_days(1):
            rejected += 1
            errors.append({"row": idx, "reason": f"Future dutyDate not permitted: {item.dutyDate.isoformat()}"})
            continue

        dup_key = (str(person.id), item.dutyDate, item.shiftType)
        if dup_key in seen_in_batch:
            duplicates += 1
            errors.append({"row": idx, "reason": "Duplicate record inside same ingestion batch"})
            continue

        existing_duty = db.scalar(
            select(DutyRecord.id).where(
                DutyRecord.personnel_id == person.id,
                DutyRecord.duty_date == item.dutyDate,
                DutyRecord.shift_type == item.shiftType,
            )
        )
        if existing_duty:
            duplicates += 1
            errors.append({"row": idx, "reason": "Duplicate duty record already persisted"})
            continue

        duty = DutyRecord(
            id=uuid.uuid4(),
            personnel_id=person.id,
            duty_date=item.dutyDate,
            shift_type=item.shiftType,
            duration_hours=item.durationHours,
            is_night_duty=item.isNightDuty,
            rest_hours_after=item.restHoursAfter,
            training_load_level=item.trainingLoadLevel,
            deployment_category=item.deploymentCategory,
            unit_assignment=item.unitAssignment or person.unit_cohort,
            source_id=source.id,
            batch_id=batch.id,
        )
        db.add(duty)
        db.flush()

        db.add(
            DataProvenance(
                id=uuid.uuid4(),
                source_id=source.id,
                batch_id=batch.id,
                entity_type="duty_record",
                entity_id=duty.id,
                field_state="Observed",
                observation_window_days=1,
                source_record_count=1,
                quality_status="Adequate",
                confidence="High",
                evidence_completeness=100,
                input_refs=[source.source_code, batch.batch_code],
            )
        )
        seen_in_batch.add(dup_key)
        dates_seen.append(item.dutyDate)
        accepted += 1

    if accepted == 0 and rejected > 0:
        batch.status = "rejected"
    elif accepted == 0 and duplicates > 0:
        batch.status = "duplicate"
    elif rejected > 0 or duplicates > 0:
        batch.status = "partial"
    else:
        batch.status = "completed"

    batch.accepted_records = accepted
    batch.rejected_records = rejected
    batch.duplicate_records = duplicates
    batch.error_summary = errors[:50]
    batch.coverage_start = min(dates_seen) if dates_seen else None
    batch.coverage_end = max(dates_seen) if dates_seen else None
    batch.completed_at = _utcnow()

    if accepted > 0:
        source.connection_status = "active"
        source.updated_at = _utcnow()

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        existing_after = db.scalar(
            select(IngestionBatch).where(IngestionBatch.idempotency_key == idempotency_key)
        )
        if existing_after and existing_after.submitted_by_user_id == actor.id:
            return {
                "batchCode": existing_after.batch_code,
                "sourceCode": source.source_code,
                "status": "duplicate",
                "idempotentReplay": True,
                "totalRecords": existing_after.total_records,
                "acceptedRecords": existing_after.accepted_records,
                "rejectedRecords": existing_after.rejected_records,
                "duplicateRecords": existing_after.duplicate_records,
                "errors": existing_after.error_summary,
            }
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Concurrent ingestion idempotency conflict.",
        )

    record_audit_event(
        db,
        actor=actor,
        action="OPERATIONAL_INGESTION_EXECUTED",
        target_resource=batch.batch_code,
        purpose_code="OPERATIONAL_INGESTION",
        outcome=f"{batch.status} ({accepted}/{batch.total_records})",
        client_ip=client_ip,
    )

    return {
        "batchCode": batch.batch_code,
        "sourceCode": source.source_code,
        "status": batch.status,
        "idempotentReplay": False,
        "totalRecords": batch.total_records,
        "acceptedRecords": accepted,
        "rejectedRecords": rejected,
        "duplicateRecords": duplicates,
        "coverageStart": batch.coverage_start.isoformat() if batch.coverage_start else None,
        "coverageEnd": batch.coverage_end.isoformat() if batch.coverage_end else None,
        "errors": errors[:50],
    }


def _timedelta_days(days: int):
    from datetime import timedelta

    return timedelta(days=days)


@router.get("/sources")
def list_data_sources(
    current_user: User = Depends(require_roles("system_admin", "ml_governance", "welfare_officer")),
    db: Session = Depends(get_db),
):
    sources = db.scalars(select(DataSource).order_by(DataSource.source_code.asc())).all()
    return [compute_source_quality_metrics(db, s) for s in sources]


@router.post("/sources", status_code=status.HTTP_201_CREATED)
def register_data_source(
    payload: DataSourceCreatePayload,
    request: Request,
    current_user: User = Depends(require_roles("system_admin")),
    db: Session = Depends(get_db),
):
    existing = db.scalar(select(DataSource).where(DataSource.source_code == payload.sourceCode))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Source code already registered.")

    source = DataSource(
        id=uuid.uuid4(),
        source_code=payload.sourceCode,
        name=payload.name,
        category=payload.category,
        adapter_type=payload.adapterType,
        connection_status="adapter_only" if payload.adapterType == "future_connector" else "configured",
        expected_freshness_hours=payload.expectedFreshnessHours,
        is_external_connected=False,
        is_active=True,
    )
    db.add(source)
    db.commit()
    db.refresh(source)

    record_audit_event(
        db,
        actor=current_user,
        action="DATA_SOURCE_REGISTERED",
        target_resource=source.source_code,
        purpose_code="SYSTEM_ADMINISTRATION",
        outcome="Authorized",
        client_ip=get_client_ip(request),
    )
    return compute_source_quality_metrics(db, source)


@router.post("/ingest")
def ingest_operational_json(
    payload: OperationalIngestPayload,
    request: Request,
    current_user: User = Depends(require_roles("system_admin")),
    db: Session = Depends(get_db),
):
    source = db.scalar(select(DataSource).where(DataSource.source_code == payload.sourceCode))
    if not source:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Data source not registered.")
    raw_rows = [r.model_dump() for r in payload.records]
    return _process_ingestion_rows(
        db,
        source=source,
        idempotency_key=payload.idempotencyKey,
        raw_rows=raw_rows,
        adapter_type="api_json",
        actor=current_user,
        client_ip=get_client_ip(request),
    )


@router.post("/ingest/csv")
def ingest_operational_csv(
    payload: CsvIngestPayload,
    request: Request,
    current_user: User = Depends(require_roles("system_admin")),
    db: Session = Depends(get_db),
):
    source = db.scalar(select(DataSource).where(DataSource.source_code == payload.sourceCode))
    if not source:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Data source not registered.")

    reader = csv.DictReader(io.StringIO(payload.csvContent.strip()))
    required_cols = {"pseudonymId", "dutyDate", "shiftType", "durationHours"}
    if not reader.fieldnames or not required_cols.issubset(set(reader.fieldnames)):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"CSV missing required header columns: {sorted(required_cols)}",
        )

    raw_rows: list[dict] = []
    for row in reader:
        raw_rows.append(
            {
                "pseudonymId": (row.get("pseudonymId") or "").strip(),
                "dutyDate": (row.get("dutyDate") or "").strip(),
                "shiftType": (row.get("shiftType") or "").strip(),
                "durationHours": row.get("durationHours"),
                "isNightDuty": str(row.get("isNightDuty", "false")).strip().lower() in {"true", "1", "yes"},
                "restHoursAfter": row.get("restHoursAfter") or 0,
                "trainingLoadLevel": (row.get("trainingLoadLevel") or "Moderate").strip(),
                "deploymentCategory": (row.get("deploymentCategory") or "").strip() or None,
                "unitAssignment": (row.get("unitAssignment") or "").strip() or None,
            }
        )

    if not raw_rows:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="CSV contains no data rows.")

    return _process_ingestion_rows(
        db,
        source=source,
        idempotency_key=payload.idempotencyKey,
        raw_rows=raw_rows,
        adapter_type="csv_upload",
        actor=current_user,
        client_ip=get_client_ip(request),
    )


@router.get("/ingestion-batches")
def list_ingestion_batches(
    current_user: User = Depends(require_roles("system_admin", "ml_governance")),
    db: Session = Depends(get_db),
):
    batches = db.scalars(
        select(IngestionBatch).order_by(IngestionBatch.started_at.desc()).limit(100)
    ).all()
    sources_map = {s.id: s.source_code for s in db.scalars(select(DataSource)).all()}
    return [
        {
            "batchCode": b.batch_code,
            "sourceCode": sources_map.get(b.source_id, "UNKNOWN"),
            "adapterType": b.adapter_type,
            "status": b.status,
            "totalRecords": b.total_records,
            "acceptedRecords": b.accepted_records,
            "rejectedRecords": b.rejected_records,
            "duplicateRecords": b.duplicate_records,
            "coverageStart": b.coverage_start.isoformat() if b.coverage_start else None,
            "coverageEnd": b.coverage_end.isoformat() if b.coverage_end else None,
            "errors": b.error_summary,
            "completedAt": b.completed_at.isoformat(),
        }
        for b in batches
    ]


@router.get("/data-quality")
def get_data_quality_overview(
    current_user: User = Depends(require_roles("system_admin", "ml_governance", "welfare_officer")),
    db: Session = Depends(get_db),
):
    return compute_dataset_quality_overview(db)


@router.get("/load-trend")
def get_operational_load_trend(
    request: Request,
    current_user: User = Depends(require_roles("welfare_officer", "commander", "system_admin")),
    db: Session = Depends(get_db),
):
    rows = db.execute(
        select(
            DutyRecord.duty_date,
            func.sum(DutyRecord.duration_hours).label("total_hours"),
            func.sum(
                case((DutyRecord.is_night_duty.is_(True), DutyRecord.duration_hours), else_=0.0)
            ).label("night_hours"),
            func.avg(DutyRecord.rest_hours_after).label("avg_rest"),
            func.count(DutyRecord.id).label("shift_count"),
        )
        .group_by(DutyRecord.duty_date)
        .order_by(DutyRecord.duty_date.asc())
    ).all()

    record_audit_event(
        db,
        actor=current_user,
        action="READ_OPERATIONAL_LOAD_TREND",
        target_resource="AGGREGATE_DUTY_TREND",
        purpose_code="OPERATIONAL_OVERSIGHT",
        outcome="Authorized",
        client_ip=get_client_ip(request),
    )

    return [
        {
            "period": row.duty_date.isoformat(),
            "dayDutyHrs": round(float((row.total_hours or 0) - (row.night_hours or 0)), 1),
            "nightDutyHrs": round(float(row.night_hours or 0), 1),
            "restOpportunityHrs": round(float(row.avg_rest or 0), 1),
            "shiftCount": int(row.shift_count or 0),
        }
        for row in rows
    ]
