"""Initial ASHA-Vaani schema: users, patients, visits, referrals.

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-13
"""

from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = "0001_initial"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("phone", sa.String(length=32), nullable=False),
        sa.Column("role", sa.String(length=24), nullable=False),
        sa.Column("ward", sa.String(length=64), nullable=False),
        sa.Column("pin_hash", sa.String(length=256), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_users_phone", "users", ["phone"], unique=True)

    op.create_table(
        "patients",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("ward", sa.String(length=64), nullable=False),
        sa.Column("category_primary", sa.String(length=32), nullable=False),
        sa.Column("age_text", sa.String(length=64), nullable=True),
        sa.Column("phone", sa.String(length=32), nullable=True),
        sa.Column("abha_id", sa.String(length=64), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_patients_full_name", "patients", ["full_name"], unique=False)
    op.create_index("ix_patients_ward", "patients", ["ward"], unique=False)
    op.create_index("ix_patients_abha_id", "patients", ["abha_id"], unique=False)

    op.create_table(
        "visits",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("client_uuid", sa.String(length=64), nullable=False),
        sa.Column("patient_id", sa.String(length=36), sa.ForeignKey("patients.id", ondelete="CASCADE"), nullable=False),
        sa.Column("recorded_by", sa.String(length=36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("category", sa.String(length=32), nullable=False),
        sa.Column("gestation_months", sa.Integer(), nullable=True),
        sa.Column("postnatal_days", sa.Integer(), nullable=True),
        sa.Column("bp_systolic", sa.Integer(), nullable=True),
        sa.Column("bp_diastolic", sa.Integer(), nullable=True),
        sa.Column("hb", sa.Float(), nullable=True),
        sa.Column("rbs", sa.Integer(), nullable=True),
        sa.Column("temp_f", sa.Float(), nullable=True),
        sa.Column("spo2_pct", sa.Integer(), nullable=True),
        sa.Column("fever_days", sa.Integer(), nullable=True),
        sa.Column("weight_kg", sa.Float(), nullable=True),
        sa.Column("vaccine_status", sa.String(length=128), nullable=True),
        sa.Column("med_adherence", sa.String(length=128), nullable=True),
        sa.Column("vaccines_json", sa.JSON(), nullable=False),
        sa.Column("symptoms_json", sa.JSON(), nullable=False),
        sa.Column("stock_needed_json", sa.JSON(), nullable=False),
        sa.Column("mappings_json", sa.JSON(), nullable=False),
        sa.Column("risk_level", sa.String(length=16), nullable=False),
        sa.Column("risk_reason", sa.Text(), nullable=False),
        sa.Column("followup_due_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("transcript", sa.Text(), nullable=False),
        sa.Column("engine_used", sa.String(length=64), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_visits_client_uuid", "visits", ["client_uuid"], unique=True)
    op.create_index("ix_visits_patient_id", "visits", ["patient_id"], unique=False)
    op.create_index("ix_visits_category", "visits", ["category"], unique=False)
    op.create_index("ix_visits_risk_level", "visits", ["risk_level"], unique=False)
    op.create_index("ix_visits_created_at", "visits", ["created_at"], unique=False)

    op.create_table(
        "referrals",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("visit_id", sa.String(length=36), sa.ForeignKey("visits.id", ondelete="CASCADE"), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("doctor_notes", sa.Text(), nullable=True),
        sa.Column("notified_via", sa.String(length=64), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_referrals_visit_id", "referrals", ["visit_id"], unique=True)
    op.create_index("ix_referrals_status", "referrals", ["status"], unique=False)


def downgrade() -> None:
    op.drop_table("referrals")
    op.drop_table("visits")
    op.drop_table("patients")
    op.drop_table("users")
