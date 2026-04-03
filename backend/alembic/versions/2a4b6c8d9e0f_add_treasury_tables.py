"""add_treasury_tables

Revision ID: 2a4b6c8d9e0f
Revises: 1c2d3e4f5a6b
Create Date: 2026-03-21 20:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "2a4b6c8d9e0f"
down_revision: Union[str, None] = "1c2d3e4f5a6b"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("banks", sa.Column("compulsory_reserve_rate", sa.Float(), nullable=False, server_default="0.21"))
    op.add_column("banks", sa.Column("interbank_exposure_limit", sa.Float(), nullable=False, server_default="0.25"))
    op.alter_column("banks", "compulsory_reserve_rate", server_default=None)
    op.alter_column("banks", "interbank_exposure_limit", server_default=None)

    op.add_column("interbank_loans", sa.Column("cdi_rate", sa.Float(), nullable=True))
    op.add_column("interbank_loans", sa.Column("spread", sa.Float(), nullable=False, server_default="0"))
    op.add_column("interbank_loans", sa.Column("counterparty", sa.String(length=100), nullable=True))
    op.alter_column("interbank_loans", "spread", server_default=None)

    op.create_table(
        "treasury_positions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("bank_id", sa.Integer(), nullable=False),
        sa.Column("day", sa.Integer(), nullable=False),
        sa.Column("demand_deposits", sa.Float(), nullable=False, server_default="0"),
        sa.Column("compulsory_reserve_rate", sa.Float(), nullable=False, server_default="0.21"),
        sa.Column("compulsory_reserve_amount", sa.Float(), nullable=False, server_default="0"),
        sa.Column("available_cash", sa.Float(), nullable=False, server_default="0"),
        sa.Column("reserve_deficit", sa.Float(), nullable=False, server_default="0"),
        sa.Column("penalty_amount", sa.Float(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["bank_id"], ["banks.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("bank_id", "day", name="uq_treasury_bank_day"),
    )
    op.create_index(op.f("ix_treasury_positions_bank_id"), "treasury_positions", ["bank_id"], unique=False)

    op.create_table(
        "government_bonds",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("bank_id", sa.Integer(), nullable=False),
        sa.Column("type", sa.String(length=20), nullable=False),
        sa.Column("face_value", sa.Float(), nullable=False),
        sa.Column("purchase_price", sa.Float(), nullable=False),
        sa.Column("current_price", sa.Float(), nullable=False),
        sa.Column("purchase_day", sa.Integer(), nullable=False),
        sa.Column("maturity_day", sa.Integer(), nullable=False),
        sa.Column("coupon_rate", sa.Float(), nullable=True),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="held"),
        sa.Column("sold_price", sa.Float(), nullable=True),
        sa.Column("sold_day", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["bank_id"], ["banks.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_government_bonds_bank_id"), "government_bonds", ["bank_id"], unique=False)
    op.create_index("ix_bond_bank_status", "government_bonds", ["bank_id", "status"], unique=False)

    op.create_table(
        "cash_flow_projections",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("bank_id", sa.Integer(), nullable=False),
        sa.Column("day", sa.Integer(), nullable=False),
        sa.Column("projected_inflows", sa.Float(), nullable=False, server_default="0"),
        sa.Column("projected_outflows", sa.Float(), nullable=False, server_default="0"),
        sa.Column("net_flow", sa.Float(), nullable=False, server_default="0"),
        sa.Column("liquidity_coverage_ratio", sa.Float(), nullable=False, server_default="1"),
        sa.Column("maturity_gap", sa.String(), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["bank_id"], ["banks.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("bank_id", "day", name="uq_cashflow_bank_day"),
    )
    op.create_index(op.f("ix_cash_flow_projections_bank_id"), "cash_flow_projections", ["bank_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_cash_flow_projections_bank_id"), table_name="cash_flow_projections")
    op.drop_table("cash_flow_projections")

    op.drop_index("ix_bond_bank_status", table_name="government_bonds")
    op.drop_index(op.f("ix_government_bonds_bank_id"), table_name="government_bonds")
    op.drop_table("government_bonds")

    op.drop_index(op.f("ix_treasury_positions_bank_id"), table_name="treasury_positions")
    op.drop_table("treasury_positions")

    op.drop_column("interbank_loans", "counterparty")
    op.drop_column("interbank_loans", "spread")
    op.drop_column("interbank_loans", "cdi_rate")

    op.drop_column("banks", "interbank_exposure_limit")
    op.drop_column("banks", "compulsory_reserve_rate")
