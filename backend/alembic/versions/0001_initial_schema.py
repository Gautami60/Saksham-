"""Initial SAKSHAM schema: identity and domain tables.

Revision ID: 0001_initial_schema
Revises: None
Create Date: 2026-12-23
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE SCHEMA IF NOT EXISTS identity")

    # 1. identity.users (personnel_id FK added after public.personnel is created)
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("username", sa.String(length=80), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("role", sa.String(length=40), nullable=False),
        sa.Column("actor_code", sa.String(length=40), nullable=False, unique=True),
        sa.Column("display_name", sa.String(length=120), nullable=False),
        sa.Column("unit_cohort", sa.String(length=120), nullable=True),
        sa.Column("personnel_id", sa.Uuid(as_uuid=True), nullable=True, unique=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint(
            "role IN ('personnel', 'welfare_officer', 'commander', 'clinical_professional', 'system_admin', 'ml_governance')",
            name="valid_user_role",
        ),
        schema="identity",
    )
    op.create_index("ix_identity_users_username", "users", ["username"], unique=True, schema="identity")
    op.create_index("ix_identity_users_actor_code", "users", ["actor_code"], unique=True, schema="identity")
    op.create_index("ix_identity_users_role_active", "users", ["role", "is_active"], schema="identity")

    # 2. identity.sessions
    op.create_table(
        "sessions",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("identity.users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("token_hash", sa.String(length=64), nullable=False, unique=True),
        sa.Column("csrf_token_hash", sa.String(length=64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("client_ip", sa.String(length=64), nullable=True),
        sa.Column("user_agent", sa.String(length=255), nullable=True),
        schema="identity",
    )
    op.create_index("ix_identity_sessions_user_id", "sessions", ["user_id"], schema="identity")
    op.create_index("ix_identity_sessions_token_hash", "sessions", ["token_hash"], unique=True, schema="identity")
    op.create_index("ix_identity_sessions_expires_at", "sessions", ["expires_at"], schema="identity")
    op.create_index(
        "ix_identity_sessions_user_active",
        "sessions",
        ["user_id", "revoked_at", "expires_at"],
        schema="identity",
    )

    # 3. public.personnel
    op.create_table(
        "personnel",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("pseudonym_id", sa.String(length=64), nullable=False, unique=True),
        sa.Column("display_code", sa.String(length=40), nullable=False, unique=True),
        sa.Column("unit_cohort", sa.String(length=120), nullable=False),
        sa.Column("role_category", sa.String(length=120), nullable=False),
        sa.Column("service_band", sa.String(length=40), nullable=False),
        sa.Column("duty_duration_7d_hours", sa.Float(), nullable=False, server_default="0"),
        sa.Column("night_duty_count_14d", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("consecutive_duty_days", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("deployment_category", sa.String(length=60), nullable=False),
        sa.Column("deployment_days", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("training_load_level", sa.String(length=30), nullable=False, server_default="Moderate"),
        sa.Column("rest_hours_avg_7d", sa.Float(), nullable=False, server_default="0"),
        sa.Column("recovery_debt_index", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("current_state", sa.String(length=30), nullable=False, server_default="Baseline"),
        sa.Column("trajectory", sa.String(length=30), nullable=False, server_default="Stable"),
        sa.Column("confidence", sa.String(length=20), nullable=False, server_default="Moderate"),
        sa.Column("evidence_completeness", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("contributing_indicators", sa.JSON(), nullable=False),
        sa.Column("recommended_next_step", sa.String(length=255), nullable=False, server_default="Continue monitoring"),
        sa.Column(
            "human_review_status", sa.String(length=40), nullable=False, server_default="No Intervention Required"
        ),
        sa.Column("baseline_confidence", sa.String(length=20), nullable=False, server_default="Moderate"),
        sa.Column("data_sufficiency_pct", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("wearable_linked", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column(
            "assigned_officer_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("identity.users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("last_check_in_at", sa.String(length=80), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("deployment_days >= 0", name="non_negative_deployment_days"),
        sa.CheckConstraint("recovery_debt_index >= 0 AND recovery_debt_index <= 100", name="recovery_debt_bounds"),
        sa.CheckConstraint("evidence_completeness >= 0 AND evidence_completeness <= 100", name="evidence_bounds"),
        sa.CheckConstraint("data_sufficiency_pct >= 0 AND data_sufficiency_pct <= 100", name="sufficiency_bounds"),
        sa.CheckConstraint(
            "current_state IN ('Baseline', 'Watch', 'Elevated', 'Priority Review')",
            name="valid_personnel_state",
        ),
        sa.CheckConstraint(
            "trajectory IN ('Improving', 'Stable', 'Deteriorating')",
            name="valid_personnel_trajectory",
        ),
        sa.CheckConstraint("confidence IN ('High', 'Moderate', 'Limited')", name="valid_personnel_confidence"),
        schema="public",
    )
    op.create_index("ix_public_personnel_pseudonym_id", "personnel", ["pseudonym_id"], unique=True, schema="public")
    op.create_index("ix_public_personnel_unit_cohort", "personnel", ["unit_cohort"], schema="public")
    op.create_index(
        "ix_public_personnel_assigned_officer_id", "personnel", ["assigned_officer_id"], schema="public"
    )
    op.create_index(
        "ix_public_personnel_cohort_state", "personnel", ["unit_cohort", "current_state"], schema="public"
    )

    # Complete circular FK from identity.users.personnel_id -> public.personnel.id
    op.create_foreign_key(
        "fk_users_personnel_id_personnel",
        "users",
        "personnel",
        ["personnel_id"],
        ["id"],
        source_schema="identity",
        referent_schema="public",
        ondelete="SET NULL",
    )

    # 4. public.duty_records
    op.create_table(
        "duty_records",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "personnel_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("public.personnel.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("duty_date", sa.Date(), nullable=False),
        sa.Column("shift_type", sa.String(length=40), nullable=False),
        sa.Column("duration_hours", sa.Float(), nullable=False),
        sa.Column("is_night_duty", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("rest_hours_after", sa.Float(), nullable=False, server_default="0"),
        sa.Column("training_load_level", sa.String(length=30), nullable=False, server_default="Moderate"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("personnel_id", "duty_date", "shift_type", name="uq_personnel_duty_shift"),
        sa.CheckConstraint("duration_hours > 0 AND duration_hours <= 24", name="valid_duration_hours"),
        sa.CheckConstraint("rest_hours_after >= 0 AND rest_hours_after <= 72", name="valid_rest_hours"),
        schema="public",
    )
    op.create_index("ix_public_duty_records_personnel_id", "duty_records", ["personnel_id"], schema="public")
    op.create_index("ix_public_duty_records_date", "duty_records", ["duty_date"], schema="public")

    # 5. public.wellness_checkins
    op.create_table(
        "wellness_checkins",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("checkin_code", sa.String(length=64), nullable=False, unique=True),
        sa.Column(
            "personnel_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("public.personnel.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("checkin_date", sa.Date(), nullable=False),
        sa.Column("sleep_quality", sa.Integer(), nullable=False),
        sa.Column("physical_fatigue", sa.Integer(), nullable=False),
        sa.Column("workload_manageability", sa.Integer(), nullable=False),
        sa.Column("recovery_satisfaction", sa.Integer(), nullable=False),
        sa.Column("voluntary_note", sa.Text(), nullable=False, server_default=""),
        sa.Column("urgent_support_requested", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("consent_verified", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("sync_status", sa.String(length=40), nullable=False, server_default="Synced"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("sleep_quality BETWEEN 1 AND 5", name="valid_sleep_quality"),
        sa.CheckConstraint("physical_fatigue BETWEEN 1 AND 5", name="valid_physical_fatigue"),
        sa.CheckConstraint("workload_manageability BETWEEN 1 AND 5", name="valid_workload_manageability"),
        sa.CheckConstraint("recovery_satisfaction BETWEEN 1 AND 5", name="valid_recovery_satisfaction"),
        schema="public",
    )
    op.create_index("ix_public_wellness_checkins_code", "wellness_checkins", ["checkin_code"], unique=True, schema="public")
    op.create_index("ix_public_wellness_personnel_date", "wellness_checkins", ["personnel_id", "checkin_date"], schema="public")

    # 6. public.consents
    op.create_table(
        "consents",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("consent_code", sa.String(length=32), nullable=False),
        sa.Column(
            "personnel_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("public.personnel.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("category", sa.String(length=120), nullable=False),
        sa.Column("purpose", sa.String(length=255), nullable=False),
        sa.Column("voluntary", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("granted", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("retention_window", sa.String(length=120), nullable=False),
        sa.Column("accessible_by", sa.JSON(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("personnel_id", "consent_code", name="uq_personnel_consent_code"),
        schema="public",
    )
    op.create_index("ix_public_consents_personnel_granted", "consents", ["personnel_id", "granted"], schema="public")

    # 7. public.review_cases
    op.create_table(
        "review_cases",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("case_code", sa.String(length=40), nullable=False, unique=True),
        sa.Column(
            "personnel_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("public.personnel.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "assigned_officer_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("identity.users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "clinical_assignee_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("identity.users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("unit_cohort", sa.String(length=120), nullable=False),
        sa.Column("detected_pattern", sa.Text(), nullable=False),
        sa.Column("evidence_sources", sa.JSON(), nullable=False),
        sa.Column("missing_information", sa.JSON(), nullable=False),
        sa.Column("applicable_policy", sa.String(length=160), nullable=False),
        sa.Column("recommended_level", sa.Integer(), nullable=False),
        sa.Column("recommended_intervention_title", sa.String(length=255), nullable=False),
        sa.Column("authorized_decision_owner", sa.String(length=120), nullable=False),
        sa.Column("status", sa.String(length=40), nullable=False, server_default="Pending Human Review"),
        sa.Column("evidence_completeness", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("follow_up_date", sa.Date(), nullable=False),
        sa.Column("review_notes", sa.Text(), nullable=False, server_default=""),
        sa.Column("decision_reason", sa.Text(), nullable=True),
        sa.Column("observed_outcome", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("recommended_level BETWEEN 0 AND 4", name="valid_recommended_level"),
        sa.CheckConstraint("evidence_completeness BETWEEN 0 AND 100", name="valid_case_evidence"),
        sa.CheckConstraint(
            "status IN ('Pending Human Review', 'Accepted', 'Modified', 'Rejected', "
            "'No Intervention Required', 'Follow-up Scheduled', 'Completed')",
            name="valid_review_status",
        ),
        schema="public",
    )
    op.create_index("ix_public_review_cases_code", "review_cases", ["case_code"], unique=True, schema="public")
    op.create_index(
        "ix_public_review_cases_assigned_status",
        "review_cases",
        ["assigned_officer_id", "status"],
        schema="public",
    )

    # 8. public.intervention_decisions
    op.create_table(
        "intervention_decisions",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "case_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("public.review_cases.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "decided_by_user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("identity.users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("status", sa.String(length=40), nullable=False),
        sa.Column("decision_reason", sa.Text(), nullable=False),
        sa.Column("follow_up_date", sa.Date(), nullable=False),
        sa.Column("observed_outcome", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint(
            "status IN ('Pending Human Review', 'Accepted', 'Modified', 'Rejected', "
            "'No Intervention Required', 'Follow-up Scheduled', 'Completed')",
            name="valid_decision_status",
        ),
        schema="public",
    )
    op.create_index(
        "ix_public_decisions_case_created",
        "intervention_decisions",
        ["case_id", "created_at"],
        schema="public",
    )

    # 9. public.notifications
    op.create_table(
        "notifications",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("notification_code", sa.String(length=48), nullable=False, unique=True),
        sa.Column(
            "recipient_user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("identity.users.id", ondelete="CASCADE"),
            nullable=True,
        ),
        sa.Column("visible_to_roles", sa.JSON(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("detail", sa.Text(), nullable=False),
        sa.Column("severity", sa.String(length=20), nullable=False, server_default="info"),
        sa.Column("target_module", sa.String(length=64), nullable=False, server_default="notifications"),
        sa.Column("unread", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("severity IN ('info', 'warning', 'priority')", name="valid_notification_severity"),
        schema="public",
    )
    op.create_index(
        "ix_public_notifications_code", "notifications", ["notification_code"], unique=True, schema="public"
    )
    op.create_index(
        "ix_public_notifications_recipient_unread",
        "notifications",
        ["recipient_user_id", "unread"],
        schema="public",
    )

    # 10. public.audit_events
    op.create_table(
        "audit_events",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("event_code", sa.String(length=48), nullable=False, unique=True),
        sa.Column(
            "actor_user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("identity.users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("actor_role", sa.String(length=60), nullable=False),
        sa.Column("actor_code", sa.String(length=60), nullable=False),
        sa.Column("action", sa.String(length=120), nullable=False),
        sa.Column("target_resource", sa.String(length=120), nullable=False),
        sa.Column("purpose_code", sa.String(length=80), nullable=False),
        sa.Column("outcome", sa.String(length=60), nullable=False),
        sa.Column("client_ip", sa.String(length=64), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        schema="public",
    )
    op.create_index("ix_public_audit_events_code", "audit_events", ["event_code"], unique=True, schema="public")
    op.create_index("ix_public_audit_events_timestamp", "audit_events", ["created_at"], schema="public")
    op.create_index(
        "ix_public_audit_events_actor_action", "audit_events", ["actor_user_id", "action"], schema="public"
    )


def downgrade() -> None:
    op.drop_table("audit_events", schema="public")
    op.drop_table("notifications", schema="public")
    op.drop_table("intervention_decisions", schema="public")
    op.drop_table("review_cases", schema="public")
    op.drop_table("consents", schema="public")
    op.drop_table("wellness_checkins", schema="public")
    op.drop_table("duty_records", schema="public")
    op.drop_constraint("fk_users_personnel_id_personnel", "users", schema="identity", type_="foreignkey")
    op.drop_table("personnel", schema="public")
    op.drop_table("sessions", schema="identity")
    op.drop_table("users", schema="identity")
    op.execute("DROP SCHEMA IF EXISTS identity")
