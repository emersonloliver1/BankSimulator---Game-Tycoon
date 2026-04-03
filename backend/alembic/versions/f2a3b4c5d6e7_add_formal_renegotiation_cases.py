"""add formal renegotiation cases

Revision ID: f2a3b4c5d6e7
Revises: e1f2a3b4c5d6
Create Date: 2026-03-11 17:10:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "f2a3b4c5d6e7"
down_revision: Union[str, None] = "e1f2a3b4c5d6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("bank_policies", sa.Column("renegotiation_max_extension_months", sa.Integer(), nullable=True, server_default="18"))
    op.add_column("bank_policies", sa.Column("renegotiation_max_rate_discount_pct", sa.Float(), nullable=True, server_default="15.0"))
    op.add_column("bank_policies", sa.Column("renegotiation_max_late_fee_discount_pct", sa.Float(), nullable=True, server_default="35.0"))
    op.add_column("bank_policies", sa.Column("renegotiation_card_max_installments", sa.Integer(), nullable=True, server_default="12"))

    op.add_column("daily_profit_snapshots", sa.Column("renegotiated_cases", sa.Integer(), nullable=True, server_default="0"))
    op.add_column("daily_profit_snapshots", sa.Column("renegotiated_amount", sa.Float(), nullable=True, server_default="0.0"))

    op.create_table(
        "renegotiation_cases",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("bank_id", sa.Integer(), sa.ForeignKey("banks.id"), nullable=False),
        sa.Column("client_id", sa.Integer(), sa.ForeignKey("clients.id"), nullable=False),
        sa.Column("target_type", sa.String(length=20), nullable=False),
        sa.Column("target_id", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="accepted"),
        sa.Column("origin", sa.String(length=20), nullable=False, server_default="backoffice"),
        sa.Column("created_day", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("week_number", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("debt_amount", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("projected_recovery", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("snapshot", sa.JSON(), nullable=False, server_default=sa.text("'{}'::json")),
        sa.Column("offered_terms", sa.JSON(), nullable=False, server_default=sa.text("'{}'::json")),
        sa.Column("outcome", sa.JSON(), nullable=False, server_default=sa.text("'{}'::json")),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now()),
    )
    op.create_index("ix_renegotiation_cases_bank_id", "renegotiation_cases", ["bank_id"])
    op.create_index("ix_renegotiation_cases_client_id", "renegotiation_cases", ["client_id"])
    op.create_index("ix_renegotiation_cases_target_type", "renegotiation_cases", ["target_type"])
    op.create_index("ix_renegotiation_cases_target_id", "renegotiation_cases", ["target_id"])
    op.create_index("ix_renegotiation_cases_status", "renegotiation_cases", ["status"])
    op.create_index("ix_renegotiation_cases_created_day", "renegotiation_cases", ["created_day"])
    op.create_index("ix_renegotiation_cases_week_number", "renegotiation_cases", ["week_number"])


def downgrade() -> None:
    op.drop_index("ix_renegotiation_cases_week_number", table_name="renegotiation_cases")
    op.drop_index("ix_renegotiation_cases_created_day", table_name="renegotiation_cases")
    op.drop_index("ix_renegotiation_cases_status", table_name="renegotiation_cases")
    op.drop_index("ix_renegotiation_cases_target_id", table_name="renegotiation_cases")
    op.drop_index("ix_renegotiation_cases_target_type", table_name="renegotiation_cases")
    op.drop_index("ix_renegotiation_cases_client_id", table_name="renegotiation_cases")
    op.drop_index("ix_renegotiation_cases_bank_id", table_name="renegotiation_cases")
    op.drop_table("renegotiation_cases")

    op.drop_column("daily_profit_snapshots", "renegotiated_amount")
    op.drop_column("daily_profit_snapshots", "renegotiated_cases")

    op.drop_column("bank_policies", "renegotiation_card_max_installments")
    op.drop_column("bank_policies", "renegotiation_max_late_fee_discount_pct")
    op.drop_column("bank_policies", "renegotiation_max_rate_discount_pct")
    op.drop_column("bank_policies", "renegotiation_max_extension_months")
