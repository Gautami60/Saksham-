"""Add data_sources, ingestion_batches, data_provenance, and duty provenance columns.

Revision ID: 0002_operational_ingestion_provenance
Revises: 0001_initial_schema
Create Date: 2026-12-23
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002_ingestion_provenance"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "data_sources",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("source_code", sa.String(length=48), nullable=False, unique=True),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("category", sa.String(length=40), nullable=False),
        sa.Column("adapter_type", sa.String(length=40), nullable=False, server_default="csv_upload"),
        sa.Column("connection_status", sa.String(length=40), nullable=False, server_default="configured"),
        sa.Column("expected_freshness_hours", sa.Integer(), nullable=False, server_default="24"),
        sa.Column("is_external_connected", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint(
            "category IN ('hrms', 'duty_schedule', 'training', 'deployment', 'voluntary_wellness', 'csv_upload')",
            name="valid_source_category",
        ),
        sa.CheckConstraint("expected_freshness_hours > 0", name="valid_freshness_threshold"),
        schema="public",
    )
    op.create_index("ix_public_data_sources_code", "data_sources", ["source_code"], unique=True, schema="public")

    op.create_table(
        "ingestion_batches",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("batch_code", sa.String(length=48), nullable=False, unique=True),
        sa.Column(
            "source_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("public.data_sources.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("idempotency_key", sa.String(length=128), nullable=False, unique=True),
        sa.Column(
            "submitted_by_user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("identity.users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("adapter_type", sa.String(length=40), nullable=False, server_default="api_json"),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="completed"),
        sa.Column("total_records", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("accepted_records", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("rejected_records", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("duplicate_records", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("error_summary", sa.JSON(), nullable=False),
        sa.Column("coverage_start", sa.Date(), nullable=True),
        sa.Column("coverage_end", sa.Date(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint(
            "status IN ('completed', 'partial', 'rejected', 'duplicate')",
            name="valid_ingestion_status",
        ),
        schema="public",
    )
    op.create_index("ix_public_ingestion_batches_code", "ingestion_batches", ["batch_code"], unique=True, schema="public")
    op.create_index(
        "ix_public_ingestion_batches_idempotency", "ingestion_batches", ["idempotency_key"], unique=True, schema="public"
    )
    op.create_index(
        "ix_public_ingestion_batches_source_started",
        "ingestion_batches",
        ["source_id", "started_at"],
        schema="public",
    )

    op.create_table(
        "data_provenance",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "source_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("public.data_sources.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "batch_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("public.ingestion_batches.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("entity_type", sa.String(length=48), nullable=False),
        sa.Column("entity_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("field_state", sa.String(length=30), nullable=False, server_default="Observed"),
        sa.Column("observation_window_days", sa.Integer(), nullable=True),
        sa.Column("source_record_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("quality_status", sa.String(length=40), nullable=False, server_default="Adequate"),
        sa.Column("confidence", sa.String(length=20), nullable=False, server_default="Moderate"),
        sa.Column("evidence_completeness", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("input_refs", sa.JSON(), nullable=False),
        sa.Column("calculated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint(
            "field_state IN ('Observed', 'Estimated', 'Missing', 'Stale', 'Invalid', 'User-declined', 'Not applicable')",
            name="valid_field_state",
        ),
        schema="public",
    )
    op.create_index("ix_public_data_provenance_entity", "data_provenance", ["entity_type", "entity_id"], schema="public")

    op.add_column(
        "duty_records",
        sa.Column("deployment_category", sa.String(length=60), nullable=True),
        schema="public",
    )
    op.add_column(
        "duty_records",
        sa.Column("unit_assignment", sa.String(length=120), nullable=True),
        schema="public",
    )
    op.add_column(
        "duty_records",
        sa.Column(
            "source_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("public.data_sources.id", ondelete="SET NULL"),
            nullable=True,
        ),
        schema="public",
    )
    op.add_column(
        "duty_records",
        sa.Column(
            "batch_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("public.ingestion_batches.id", ondelete="SET NULL"),
            nullable=True,
        ),
        schema="public",
    )
    op.create_index("ix_public_duty_records_source_id", "duty_records", ["source_id"], schema="public")
    op.create_index("ix_public_duty_records_batch_id", "duty_records", ["batch_id"], schema="public")


def downgrade() -> None:
    op.drop_index("ix_public_duty_records_batch_id", table_name="duty_records", schema="public")
    op.drop_index("ix_public_duty_records_source_id", table_name="duty_records", schema="public")
    op.drop_column("duty_records", "batch_id", schema="public")
    op.drop_column("duty_records", "source_id", schema="public")
    op.drop_column("duty_records", "unit_assignment", schema="public")
    op.drop_column("duty_records", "deployment_category", schema="public")
    op.drop_table("data_provenance", schema="public")
    op.drop_table("ingestion_batches", schema="public")
    op.drop_table("data_sources", schema="public")
