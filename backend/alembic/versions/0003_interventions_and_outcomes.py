"""Add interventions, outcome_measurements, decision evidence_ref, and extended review statuses.

Revision ID: 0003_interventions_and_outcomes
Revises: 0002_operational_ingestion_provenance
Create Date: 2026-12-23
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0003_interventions_and_outcomes"
down_revision: Union[str, None] = "0002_ingestion_provenance"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "intervention_decisions",
        sa.Column("evidence_ref", sa.String(length=160), nullable=True),
        schema="public",
    )

    op.drop_constraint(
        op.f("ck_review_cases_valid_review_status"),
        "review_cases",
        schema="public",
        type_="check",
    )
    op.create_check_constraint(
        "valid_review_status",
        "review_cases",
        "status IN ('Pending Human Review', 'Under Review', 'Accepted', 'Modified', 'Rejected', "
        "'No Intervention Required', 'Intervention Initiated', 'Follow-up Due', 'Follow-up Scheduled', "
        "'Completed', 'Closed')",
        schema="public",
    )

    op.drop_constraint(
        op.f("ck_intervention_decisions_valid_decision_status"),
        "intervention_decisions",
        schema="public",
        type_="check",
    )
    op.create_check_constraint(
        "valid_decision_status",
        "intervention_decisions",
        "status IN ('Pending Human Review', 'Under Review', 'Accepted', 'Modified', 'Rejected', "
        "'No Intervention Required', 'Intervention Initiated', 'Follow-up Due', 'Follow-up Scheduled', "
        "'Completed', 'Closed')",
        schema="public",
    )

    op.create_table(
        "interventions",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("intervention_code", sa.String(length=48), nullable=False, unique=True),
        sa.Column(
            "case_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("public.review_cases.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "personnel_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("public.personnel.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("category", sa.String(length=80), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("reason_for_recommendation", sa.Text(), nullable=False),
        sa.Column(
            "approved_by_user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("identity.users.id", ondelete="RESTRICT"),
            nullable=True,
        ),
        sa.Column(
            "responsible_user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("identity.users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("approval_status", sa.String(length=32), nullable=False, server_default="Pending Approval"),
        sa.Column("start_date", sa.Date(), nullable=True),
        sa.Column("target_follow_up_date", sa.Date(), nullable=False),
        sa.Column("actual_completion_date", sa.Date(), nullable=True),
        sa.Column("outcome_status", sa.String(length=32), nullable=False, server_default="Not Measured"),
        sa.Column("notes", sa.Text(), nullable=False, server_default=""),
        sa.Column("supporting_evidence", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("case_id", "category", name="uq_intervention_case_category"),
        sa.CheckConstraint(
            "approval_status IN ('Pending Approval', 'Approved', 'Active', 'Completed', 'Cancelled')",
            name="valid_approval_status",
        ),
        sa.CheckConstraint(
            "outcome_status IN ('Not Measured', 'Improved', 'No Significant Change', 'Deteriorated', 'Inconclusive')",
            name="valid_outcome_status",
        ),
        sa.CheckConstraint(
            "category IN ('Duty and Workload Adjustment', 'Rest and Recovery Opportunity', "
            "'Training Workload Review', 'Welfare Officer Follow-up', 'Voluntary Support Referral', "
            "'Authorized Professional Referral')",
            name="valid_intervention_category",
        ),
        schema="public",
    )
    op.create_index(
        "ix_public_interventions_code", "interventions", ["intervention_code"], unique=True, schema="public"
    )
    op.create_index(
        "ix_public_interventions_responsible_status",
        "interventions",
        ["responsible_user_id", "approval_status"],
        schema="public",
    )

    op.create_table(
        "outcome_measurements",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("measurement_code", sa.String(length=48), nullable=False, unique=True),
        sa.Column(
            "intervention_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("public.interventions.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "case_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("public.review_cases.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "measured_by_user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("identity.users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("pre_operational_snapshot", sa.JSON(), nullable=True),
        sa.Column("post_operational_snapshot", sa.JSON(), nullable=True),
        sa.Column("pre_wellness_snapshot", sa.JSON(), nullable=True),
        sa.Column("post_wellness_snapshot", sa.JSON(), nullable=True),
        sa.Column("outcome_classification", sa.String(length=32), nullable=False, server_default="Not Measured"),
        sa.Column("reviewer_assessment", sa.Text(), nullable=False),
        sa.Column("causal_caveat", sa.Text(), nullable=False),
        sa.Column("measured_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint(
            "outcome_classification IN ('Not Measured', 'Improved', 'No Significant Change', 'Deteriorated', 'Inconclusive')",
            name="valid_outcome_class",
        ),
        schema="public",
    )
    op.create_index(
        "ix_public_outcomes_code", "outcome_measurements", ["measurement_code"], unique=True, schema="public"
    )
    op.create_index(
        "ix_public_outcomes_intervention_date",
        "outcome_measurements",
        ["intervention_id", "measured_at"],
        schema="public",
    )


def downgrade() -> None:
    op.drop_table("outcome_measurements", schema="public")
    op.drop_table("interventions", schema="public")
    op.drop_constraint(
        op.f("ck_intervention_decisions_valid_decision_status"),
        "intervention_decisions",
        schema="public",
        type_="check",
    )
    op.create_check_constraint(
        "valid_decision_status",
        "intervention_decisions",
        "status IN ('Pending Human Review', 'Accepted', 'Modified', 'Rejected', "
        "'No Intervention Required', 'Follow-up Scheduled', 'Completed')",
        schema="public",
    )
    op.drop_constraint(
        op.f("ck_review_cases_valid_review_status"),
        "review_cases",
        schema="public",
        type_="check",
    )
    op.create_check_constraint(
        "valid_review_status",
        "review_cases",
        "status IN ('Pending Human Review', 'Accepted', 'Modified', 'Rejected', "
        "'No Intervention Required', 'Follow-up Scheduled', 'Completed')",
        schema="public",
    )
    op.drop_column("intervention_decisions", "evidence_ref", schema="public")
