"""SQLAlchemy 2.x domain and identity models with logical schema separation.

Schemas:
- ``identity``: Authentication accounts and revocable opaque sessions.
- ``public``: Pseudonymous personnel, operational duty, consent-gated wellness,
  human review cases, intervention decisions, notifications, and append-only audit events.
"""

from __future__ import annotations

import uuid
from datetime import date, datetime, timezone

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db.base import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


VALID_ROLES = (
    "personnel",
    "welfare_officer",
    "commander",
    "clinical_professional",
    "system_admin",
    "ml_governance",
)

VALID_REVIEW_STATUSES = (
    "Pending Human Review",
    "Under Review",
    "Accepted",
    "Modified",
    "Rejected",
    "No Intervention Required",
    "Intervention Initiated",
    "Follow-up Due",
    "Follow-up Scheduled",
    "Completed",
    "Closed",
)

VALID_APPROVAL_STATUSES = ("Pending Approval", "Approved", "Active", "Completed", "Cancelled")

VALID_OUTCOME_STATUSES = (
    "Not Measured",
    "Improved",
    "No Significant Change",
    "Deteriorated",
    "Inconclusive",
)

VALID_INTERVENTION_CATEGORIES = (
    "Duty and Workload Adjustment",
    "Rest and Recovery Opportunity",
    "Training Workload Review",
    "Welfare Officer Follow-up",
    "Voluntary Support Referral",
    "Authorized Professional Referral",
)

VALID_WELFARE_STATES = ("Baseline", "Watch", "Elevated", "Priority Review")
VALID_TRAJECTORIES = ("Improving", "Stable", "Deteriorating")
VALID_CONFIDENCES = ("High", "Moderate", "Limited")


# ---------------------------------------------------------------------------
# Identity Schema — logically separated from sensitive welfare records
# ---------------------------------------------------------------------------


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(
            f"role IN {VALID_ROLES!r}",
            name="valid_user_role",
        ),
        Index("ix_identity_users_role_active", "role", "is_active"),
        {"schema": "identity"},
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    username: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(40), nullable=False)
    actor_code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    display_name: Mapped[str] = mapped_column(String(120), nullable=False)
    unit_cohort: Mapped[str | None] = mapped_column(String(120), nullable=True)
    # Link to pseudonymous personnel record only for self-service personnel accounts
    personnel_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("public.personnel.id", ondelete="SET NULL"),
        nullable=True,
        unique=True,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )

    sessions: Mapped[list[UserSession]] = relationship(back_populates="user", cascade="all, delete-orphan")


class UserSession(Base):
    __tablename__ = "sessions"
    __table_args__ = (
        Index("ix_identity_sessions_user_active", "user_id", "revoked_at", "expires_at"),
        {"schema": "identity"},
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("identity.users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    csrf_token_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    client_ip: Mapped[str | None] = mapped_column(String(64), nullable=True)
    user_agent: Mapped[str | None] = mapped_column(String(255), nullable=True)

    user: Mapped[User] = relationship(back_populates="sessions")


# ---------------------------------------------------------------------------
# Public / Domain Schema — pseudonymous operational & welfare records
# ---------------------------------------------------------------------------


class Personnel(Base):
    __tablename__ = "personnel"
    __table_args__ = (
        CheckConstraint("deployment_days >= 0", name="non_negative_deployment_days"),
        CheckConstraint("recovery_debt_index >= 0 AND recovery_debt_index <= 100", name="recovery_debt_bounds"),
        CheckConstraint("evidence_completeness >= 0 AND evidence_completeness <= 100", name="evidence_bounds"),
        CheckConstraint("data_sufficiency_pct >= 0 AND data_sufficiency_pct <= 100", name="sufficiency_bounds"),
        CheckConstraint(f"current_state IN {VALID_WELFARE_STATES!r}", name="valid_personnel_state"),
        CheckConstraint(f"trajectory IN {VALID_TRAJECTORIES!r}", name="valid_personnel_trajectory"),
        CheckConstraint(f"confidence IN {VALID_CONFIDENCES!r}", name="valid_personnel_confidence"),
        Index("ix_public_personnel_cohort_state", "unit_cohort", "current_state"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    pseudonym_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    display_code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    unit_cohort: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    role_category: Mapped[str] = mapped_column(String(120), nullable=False)
    service_band: Mapped[str] = mapped_column(String(40), nullable=False)
    duty_duration_7d_hours: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    night_duty_count_14d: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    consecutive_duty_days: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    deployment_category: Mapped[str] = mapped_column(String(60), nullable=False)
    deployment_days: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    training_load_level: Mapped[str] = mapped_column(String(30), nullable=False, default="Moderate")
    rest_hours_avg_7d: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    recovery_debt_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    current_state: Mapped[str] = mapped_column(String(30), nullable=False, default="Baseline")
    trajectory: Mapped[str] = mapped_column(String(30), nullable=False, default="Stable")
    confidence: Mapped[str] = mapped_column(String(20), nullable=False, default="Moderate")
    evidence_completeness: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    contributing_indicators: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    recommended_next_step: Mapped[str] = mapped_column(String(255), nullable=False, default="Continue monitoring")
    human_review_status: Mapped[str] = mapped_column(
        String(40), nullable=False, default="No Intervention Required"
    )
    baseline_confidence: Mapped[str] = mapped_column(String(20), nullable=False, default="Moderate")
    data_sufficiency_pct: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    wearable_linked: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    assigned_officer_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("identity.users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    last_check_in_at: Mapped[str | None] = mapped_column(String(80), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )

    duty_records: Mapped[list[DutyRecord]] = relationship(back_populates="personnel", cascade="all, delete-orphan")
    wellness_checkins: Mapped[list[WellnessCheckIn]] = relationship(
        back_populates="personnel", cascade="all, delete-orphan"
    )
    consents: Mapped[list[ConsentRecord]] = relationship(back_populates="personnel", cascade="all, delete-orphan")
    review_cases: Mapped[list[ReviewCase]] = relationship(back_populates="personnel", cascade="all, delete-orphan")


class DutyRecord(Base):
    __tablename__ = "duty_records"
    __table_args__ = (
        UniqueConstraint("personnel_id", "duty_date", "shift_type", name="uq_personnel_duty_shift"),
        CheckConstraint("duration_hours > 0 AND duration_hours <= 24", name="valid_duration_hours"),
        CheckConstraint("rest_hours_after >= 0 AND rest_hours_after <= 72", name="valid_rest_hours"),
        Index("ix_public_duty_records_date", "duty_date"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    personnel_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("public.personnel.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    duty_date: Mapped[date] = mapped_column(Date, nullable=False)
    shift_type: Mapped[str] = mapped_column(String(40), nullable=False)
    duration_hours: Mapped[float] = mapped_column(Float, nullable=False)
    is_night_duty: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    rest_hours_after: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    training_load_level: Mapped[str] = mapped_column(String(30), nullable=False, default="Moderate")
    deployment_category: Mapped[str | None] = mapped_column(String(60), nullable=True)
    unit_assignment: Mapped[str | None] = mapped_column(String(120), nullable=True)
    source_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("public.data_sources.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    batch_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("public.ingestion_batches.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)

    personnel: Mapped[Personnel] = relationship(back_populates="duty_records")


class WellnessCheckIn(Base):
    __tablename__ = "wellness_checkins"
    __table_args__ = (
        CheckConstraint("sleep_quality BETWEEN 1 AND 5", name="valid_sleep_quality"),
        CheckConstraint("physical_fatigue BETWEEN 1 AND 5", name="valid_physical_fatigue"),
        CheckConstraint("workload_manageability BETWEEN 1 AND 5", name="valid_workload_manageability"),
        CheckConstraint("recovery_satisfaction BETWEEN 1 AND 5", name="valid_recovery_satisfaction"),
        Index("ix_public_wellness_personnel_date", "personnel_id", "checkin_date"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    checkin_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    personnel_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("public.personnel.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    checkin_date: Mapped[date] = mapped_column(Date, nullable=False)
    sleep_quality: Mapped[int] = mapped_column(Integer, nullable=False)
    physical_fatigue: Mapped[int] = mapped_column(Integer, nullable=False)
    workload_manageability: Mapped[int] = mapped_column(Integer, nullable=False)
    recovery_satisfaction: Mapped[int] = mapped_column(Integer, nullable=False)
    voluntary_note: Mapped[str] = mapped_column(Text, nullable=False, default="")
    urgent_support_requested: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    consent_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    sync_status: Mapped[str] = mapped_column(String(40), nullable=False, default="Synced")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)

    personnel: Mapped[Personnel] = relationship(back_populates="wellness_checkins")


class ConsentRecord(Base):
    __tablename__ = "consents"
    __table_args__ = (
        UniqueConstraint("personnel_id", "consent_code", name="uq_personnel_consent_code"),
        Index("ix_public_consents_personnel_granted", "personnel_id", "granted"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    consent_code: Mapped[str] = mapped_column(String(32), nullable=False)
    personnel_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("public.personnel.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    category: Mapped[str] = mapped_column(String(120), nullable=False)
    purpose: Mapped[str] = mapped_column(String(255), nullable=False)
    voluntary: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    granted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    retention_window: Mapped[str] = mapped_column(String(120), nullable=False)
    accessible_by: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )

    personnel: Mapped[Personnel] = relationship(back_populates="consents")


class ReviewCase(Base):
    __tablename__ = "review_cases"
    __table_args__ = (
        CheckConstraint("recommended_level BETWEEN 0 AND 4", name="valid_recommended_level"),
        CheckConstraint(f"status IN {VALID_REVIEW_STATUSES!r}", name="valid_review_status"),
        CheckConstraint("evidence_completeness BETWEEN 0 AND 100", name="valid_case_evidence"),
        Index("ix_public_review_cases_assigned_status", "assigned_officer_id", "status"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    case_code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    personnel_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("public.personnel.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    assigned_officer_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("identity.users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    clinical_assignee_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("identity.users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    unit_cohort: Mapped[str] = mapped_column(String(120), nullable=False)
    detected_pattern: Mapped[str] = mapped_column(Text, nullable=False)
    evidence_sources: Mapped[list[dict]] = mapped_column(JSON, nullable=False, default=list)
    missing_information: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    applicable_policy: Mapped[str] = mapped_column(String(160), nullable=False)
    recommended_level: Mapped[int] = mapped_column(Integer, nullable=False)
    recommended_intervention_title: Mapped[str] = mapped_column(String(255), nullable=False)
    authorized_decision_owner: Mapped[str] = mapped_column(String(120), nullable=False)
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="Pending Human Review")
    evidence_completeness: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    follow_up_date: Mapped[date] = mapped_column(Date, nullable=False)
    review_notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    decision_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    observed_outcome: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )

    personnel: Mapped[Personnel] = relationship(back_populates="review_cases")
    decisions: Mapped[list[InterventionDecision]] = relationship(
        back_populates="case", cascade="all, delete-orphan"
    )


class InterventionDecision(Base):
    __tablename__ = "intervention_decisions"
    __table_args__ = (
        CheckConstraint(f"status IN {VALID_REVIEW_STATUSES!r}", name="valid_decision_status"),
        Index("ix_public_decisions_case_created", "case_id", "created_at"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    case_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("public.review_cases.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    decided_by_user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("identity.users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    status: Mapped[str] = mapped_column(String(40), nullable=False)
    decision_reason: Mapped[str] = mapped_column(Text, nullable=False)
    follow_up_date: Mapped[date] = mapped_column(Date, nullable=False)
    observed_outcome: Mapped[str | None] = mapped_column(Text, nullable=True)
    evidence_ref: Mapped[str | None] = mapped_column(String(160), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)

    case: Mapped[ReviewCase] = relationship(back_populates="decisions")


class Intervention(Base):
    __tablename__ = "interventions"
    __table_args__ = (
        UniqueConstraint("case_id", "category", name="uq_intervention_case_category"),
        CheckConstraint(f"approval_status IN {VALID_APPROVAL_STATUSES!r}", name="valid_approval_status"),
        CheckConstraint(f"outcome_status IN {VALID_OUTCOME_STATUSES!r}", name="valid_outcome_status"),
        CheckConstraint(f"category IN {VALID_INTERVENTION_CATEGORIES!r}", name="valid_intervention_category"),
        Index("ix_public_interventions_responsible_status", "responsible_user_id", "approval_status"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    intervention_code: Mapped[str] = mapped_column(String(48), unique=True, nullable=False, index=True)
    case_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("public.review_cases.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    personnel_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("public.personnel.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    category: Mapped[str] = mapped_column(String(80), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    reason_for_recommendation: Mapped[str] = mapped_column(Text, nullable=False)
    approved_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("identity.users.id", ondelete="RESTRICT"),
        nullable=True,
    )
    responsible_user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("identity.users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    approval_status: Mapped[str] = mapped_column(String(32), nullable=False, default="Pending Approval")
    start_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    target_follow_up_date: Mapped[date] = mapped_column(Date, nullable=False)
    actual_completion_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    outcome_status: Mapped[str] = mapped_column(String(32), nullable=False, default="Not Measured")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    supporting_evidence: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )


class OutcomeMeasurement(Base):
    __tablename__ = "outcome_measurements"
    __table_args__ = (
        CheckConstraint(f"outcome_classification IN {VALID_OUTCOME_STATUSES!r}", name="valid_outcome_class"),
        Index("ix_public_outcomes_intervention_date", "intervention_id", "measured_at"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    measurement_code: Mapped[str] = mapped_column(String(48), unique=True, nullable=False, index=True)
    intervention_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("public.interventions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    case_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("public.review_cases.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    measured_by_user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("identity.users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    pre_operational_snapshot: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    post_operational_snapshot: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    pre_wellness_snapshot: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    post_wellness_snapshot: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    outcome_classification: Mapped[str] = mapped_column(String(32), nullable=False, default="Not Measured")
    reviewer_assessment: Mapped[str] = mapped_column(Text, nullable=False)
    causal_caveat: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default="Observed before/after change only; does not establish causal effectiveness of the intervention.",
    )
    measured_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)


class Notification(Base):
    __tablename__ = "notifications"
    __table_args__ = (
        CheckConstraint("severity IN ('info', 'warning', 'priority')", name="valid_notification_severity"),
        Index("ix_public_notifications_recipient_unread", "recipient_user_id", "unread"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    notification_code: Mapped[str] = mapped_column(String(48), unique=True, nullable=False, index=True)
    recipient_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("identity.users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    visible_to_roles: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    detail: Mapped[str] = mapped_column(Text, nullable=False)
    severity: Mapped[str] = mapped_column(String(20), nullable=False, default="info")
    target_module: Mapped[str] = mapped_column(String(64), nullable=False, default="notifications")
    unread: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)


class AuditEvent(Base):
    """Append-only governance and access audit log (no sensitive payloads)."""

    __tablename__ = "audit_events"
    __table_args__ = (
        Index("ix_public_audit_events_timestamp", "created_at"),
        Index("ix_public_audit_events_actor_action", "actor_user_id", "action"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    event_code: Mapped[str] = mapped_column(String(48), unique=True, nullable=False, index=True)
    actor_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("identity.users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    actor_role: Mapped[str] = mapped_column(String(60), nullable=False)
    actor_code: Mapped[str] = mapped_column(String(60), nullable=False)
    action: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    target_resource: Mapped[str] = mapped_column(String(120), nullable=False)
    purpose_code: Mapped[str] = mapped_column(String(80), nullable=False)
    outcome: Mapped[str] = mapped_column(String(60), nullable=False)
    client_ip: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)


# ---------------------------------------------------------------------------
# Operational Data Sources, Ingestion Batches & Provenance
# ---------------------------------------------------------------------------

VALID_SOURCE_CATEGORIES = (
    "hrms",
    "duty_schedule",
    "training",
    "deployment",
    "voluntary_wellness",
    "csv_upload",
)

VALID_FIELD_STATES = (
    "Observed",
    "Estimated",
    "Missing",
    "Stale",
    "Invalid",
    "User-declined",
    "Not applicable",
)


class DataSource(Base):
    __tablename__ = "data_sources"
    __table_args__ = (
        CheckConstraint(f"category IN {VALID_SOURCE_CATEGORIES!r}", name="valid_source_category"),
        CheckConstraint("expected_freshness_hours > 0", name="valid_freshness_threshold"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    source_code: Mapped[str] = mapped_column(String(48), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    category: Mapped[str] = mapped_column(String(40), nullable=False)
    adapter_type: Mapped[str] = mapped_column(String(40), nullable=False, default="csv_upload")
    connection_status: Mapped[str] = mapped_column(String(40), nullable=False, default="configured")
    expected_freshness_hours: Mapped[int] = mapped_column(Integer, nullable=False, default=24)
    is_external_connected: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )


class IngestionBatch(Base):
    __tablename__ = "ingestion_batches"
    __table_args__ = (
        CheckConstraint(
            "status IN ('completed', 'partial', 'rejected', 'duplicate')",
            name="valid_ingestion_status",
        ),
        Index("ix_public_ingestion_batches_source_started", "source_id", "started_at"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    batch_code: Mapped[str] = mapped_column(String(48), unique=True, nullable=False, index=True)
    source_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("public.data_sources.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    idempotency_key: Mapped[str] = mapped_column(String(128), unique=True, nullable=False, index=True)
    submitted_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("identity.users.id", ondelete="SET NULL"),
        nullable=True,
    )
    adapter_type: Mapped[str] = mapped_column(String(40), nullable=False, default="api_json")
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="completed")
    total_records: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    accepted_records: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    rejected_records: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    duplicate_records: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    error_summary: Mapped[list[dict]] = mapped_column(JSON, nullable=False, default=list)
    coverage_start: Mapped[date | None] = mapped_column(Date, nullable=True)
    coverage_end: Mapped[date | None] = mapped_column(Date, nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    completed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)


class DataProvenance(Base):
    __tablename__ = "data_provenance"
    __table_args__ = (
        CheckConstraint(f"field_state IN {VALID_FIELD_STATES!r}", name="valid_field_state"),
        Index("ix_public_data_provenance_entity", "entity_type", "entity_id"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    source_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("public.data_sources.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    batch_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("public.ingestion_batches.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    entity_type: Mapped[str] = mapped_column(String(48), nullable=False)
    entity_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)
    field_state: Mapped[str] = mapped_column(String(30), nullable=False, default="Observed")
    observation_window_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    source_record_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    quality_status: Mapped[str] = mapped_column(String(40), nullable=False, default="Adequate")
    confidence: Mapped[str] = mapped_column(String(20), nullable=False, default="Moderate")
    evidence_completeness: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    input_refs: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    calculated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
