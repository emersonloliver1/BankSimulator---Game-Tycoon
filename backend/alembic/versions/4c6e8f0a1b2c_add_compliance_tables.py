"""add_compliance_tables

Revision ID: 4c6e8f0a1b2c
Revises: 3f5e7d9c1b2a
Create Date: 2026-03-21 21:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "4c6e8f0a1b2c"
down_revision: Union[str, None] = "3f5e7d9c1b2a"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "basel_indicators",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("bank_id", sa.Integer(), nullable=False),
        sa.Column("day", sa.Integer(), nullable=False),
        sa.Column("tier1_capital", sa.Float(), nullable=False, server_default="0"),
        sa.Column("tier2_capital", sa.Float(), nullable=False, server_default="0"),
        sa.Column("total_capital", sa.Float(), nullable=False, server_default="0"),
        sa.Column("risk_weighted_assets", sa.Float(), nullable=False, server_default="0"),
        sa.Column("basel_ratio", sa.Float(), nullable=False, server_default="0"),
        sa.Column("minimum_required", sa.Float(), nullable=False, server_default="10.5"),
        sa.Column("buffer_conservation", sa.Float(), nullable=False, server_default="2.5"),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="adequate"),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["bank_id"], ["banks.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("bank_id", "day", name="uq_basel_bank_day"),
    )
    op.create_index(op.f("ix_basel_indicators_bank_id"), "basel_indicators", ["bank_id"], unique=False)

    op.create_table(
        "suspicious_activities",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("bank_id", sa.Integer(), nullable=False),
        sa.Column("client_id", sa.Integer(), nullable=False),
        sa.Column("type", sa.String(length=40), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("amount", sa.Float(), nullable=False, server_default="0"),
        sa.Column("day", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="pending"),
        sa.Column("is_real", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("reported_at", sa.DateTime(), nullable=True),
        sa.Column("penalty_amount", sa.Float(), nullable=True),
        sa.Column("deadline_day", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["bank_id"], ["banks.id"]),
        sa.ForeignKeyConstraint(["client_id"], ["clients.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_suspicious_activities_bank_id"), "suspicious_activities", ["bank_id"], unique=False)
    op.create_index(op.f("ix_suspicious_activities_client_id"), "suspicious_activities", ["client_id"], unique=False)
    op.create_index(
        "ix_suspicious_bank_status_day",
        "suspicious_activities",
        ["bank_id", "status", "day"],
        unique=False,
    )

    op.create_table(
        "audits",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("bank_id", sa.Integer(), nullable=False),
        sa.Column("type", sa.String(length=20), nullable=False),
        sa.Column("week", sa.Integer(), nullable=False),
        sa.Column("areas_evaluated", sa.Text(), nullable=False, server_default="[]"),
        sa.Column("findings", sa.Text(), nullable=False, server_default="[]"),
        sa.Column("result", sa.String(length=20), nullable=False, server_default="approved"),
        sa.Column("penalties", sa.Text(), nullable=False, server_default="[]"),
        sa.Column("response_deadline", sa.Integer(), nullable=True),
        sa.Column("response", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["bank_id"], ["banks.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_audits_bank_id"), "audits", ["bank_id"], unique=False)
    op.create_index("ix_audit_bank_week", "audits", ["bank_id", "week"], unique=False)

    op.create_table(
        "daily_balance_sheets",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("bank_id", sa.Integer(), nullable=False),
        sa.Column("day", sa.Integer(), nullable=False),
        sa.Column("cash_and_equivalents", sa.Float(), nullable=False, server_default="0"),
        sa.Column("compulsory_reserve", sa.Float(), nullable=False, server_default="0"),
        sa.Column("government_bonds", sa.Float(), nullable=False, server_default="0"),
        sa.Column("credit_operations", sa.Float(), nullable=False, server_default="0"),
        sa.Column("provision_pcld", sa.Float(), nullable=False, server_default="0"),
        sa.Column("interbank_assets", sa.Float(), nullable=False, server_default="0"),
        sa.Column("fixed_assets", sa.Float(), nullable=False, server_default="0"),
        sa.Column("total_assets", sa.Float(), nullable=False, server_default="0"),
        sa.Column("demand_deposits", sa.Float(), nullable=False, server_default="0"),
        sa.Column("time_deposits_cdb", sa.Float(), nullable=False, server_default="0"),
        sa.Column("interbank_liabilities", sa.Float(), nullable=False, server_default="0"),
        sa.Column("labor_obligations", sa.Float(), nullable=False, server_default="0"),
        sa.Column("total_liabilities", sa.Float(), nullable=False, server_default="0"),
        sa.Column("equity_capital", sa.Float(), nullable=False, server_default="0"),
        sa.Column("retained_earnings", sa.Float(), nullable=False, server_default="0"),
        sa.Column("total_equity", sa.Float(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["bank_id"], ["banks.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("bank_id", "day", name="uq_balance_bank_day"),
    )
    op.create_index(op.f("ix_daily_balance_sheets_bank_id"), "daily_balance_sheets", ["bank_id"], unique=False)

    op.create_table(
        "daily_regulatory_snapshots",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("bank_id", sa.Integer(), nullable=False),
        sa.Column("day", sa.Integer(), nullable=False),
        sa.Column("basel_ratio", sa.Float(), nullable=False, server_default="0"),
        sa.Column("basel_status", sa.String(length=20), nullable=False, server_default="adequate"),
        sa.Column("compulsory_deficit", sa.Float(), nullable=False, server_default="0"),
        sa.Column("lcr", sa.Float(), nullable=False, server_default="1"),
        sa.Column("pending_pld_alerts", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("overdue_pld_alerts", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("last_audit_result", sa.String(length=20), nullable=True),
        sa.Column("provision_adequacy", sa.Float(), nullable=False, server_default="1"),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["bank_id"], ["banks.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("bank_id", "day", name="uq_regulatory_bank_day"),
    )
    op.create_index(
        op.f("ix_daily_regulatory_snapshots_bank_id"),
        "daily_regulatory_snapshots",
        ["bank_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_daily_regulatory_snapshots_bank_id"), table_name="daily_regulatory_snapshots")
    op.drop_table("daily_regulatory_snapshots")

    op.drop_index(op.f("ix_daily_balance_sheets_bank_id"), table_name="daily_balance_sheets")
    op.drop_table("daily_balance_sheets")

    op.drop_index("ix_audit_bank_week", table_name="audits")
    op.drop_index(op.f("ix_audits_bank_id"), table_name="audits")
    op.drop_table("audits")

    op.drop_index("ix_suspicious_bank_status_day", table_name="suspicious_activities")
    op.drop_index(op.f("ix_suspicious_activities_client_id"), table_name="suspicious_activities")
    op.drop_index(op.f("ix_suspicious_activities_bank_id"), table_name="suspicious_activities")
    op.drop_table("suspicious_activities")

    op.drop_index(op.f("ix_basel_indicators_bank_id"), table_name="basel_indicators")
    op.drop_table("basel_indicators")
