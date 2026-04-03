"""add late fees and profit snapshot

Revision ID: c1f4a8b2d9e7
Revises: 94df232650c2
Create Date: 2026-03-07 16:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "c1f4a8b2d9e7"
down_revision: Union[str, None] = "94df232650c2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("bank_policies", sa.Column("late_fee_rate", sa.Float(), nullable=False, server_default="1.0"))
    op.add_column("bank_policies", sa.Column("late_penalty_pct", sa.Float(), nullable=False, server_default="2.0"))
    op.add_column("bank_policies", sa.Column("card_late_fee_rate", sa.Float(), nullable=False, server_default="1.5"))

    op.add_column("loan_payments", sa.Column("late_interest_accrued", sa.Float(), nullable=False, server_default="0.0"))
    op.add_column(
        "credit_card_invoices",
        sa.Column("late_interest_accrued", sa.Float(), nullable=False, server_default="0.0"),
    )

    op.create_table(
        "daily_profit_snapshots",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("bank_id", sa.Integer(), sa.ForeignKey("banks.id"), nullable=False),
        sa.Column("day", sa.Integer(), nullable=False),
        sa.Column("loan_interest_revenue", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("late_fee_revenue", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("card_fee_revenue", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("card_late_fee_revenue", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("collection_cost", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("total_revenue", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("total_cost", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("net_profit", sa.Float(), nullable=False, server_default="0.0"),
    )
    op.create_index(
        "ix_daily_profit_snapshots_bank_day",
        "daily_profit_snapshots",
        ["bank_id", "day"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_daily_profit_snapshots_bank_day", table_name="daily_profit_snapshots")
    op.drop_table("daily_profit_snapshots")
    op.drop_column("credit_card_invoices", "late_interest_accrued")
    op.drop_column("loan_payments", "late_interest_accrued")
    op.drop_column("bank_policies", "card_late_fee_rate")
    op.drop_column("bank_policies", "late_penalty_pct")
    op.drop_column("bank_policies", "late_fee_rate")
