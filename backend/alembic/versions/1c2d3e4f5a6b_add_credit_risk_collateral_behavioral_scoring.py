"""add credit risk collateral behavioral scoring

Revision ID: 1c2d3e4f5a6b
Revises: 0d3f4a5b6c7d
Create Date: 2026-03-21 14:10:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "1c2d3e4f5a6b"
down_revision: Union[str, None] = "0d3f4a5b6c7d"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "credit_risk_classifications",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("bank_id", sa.Integer(), sa.ForeignKey("banks.id"), nullable=False),
        sa.Column("loan_id", sa.Integer(), sa.ForeignKey("loans.id"), nullable=True),
        sa.Column("card_id", sa.Integer(), sa.ForeignKey("credit_card_accounts.id"), nullable=True),
        sa.Column("classification", sa.String(length=1), nullable=False, server_default="A"),
        sa.Column("provision_percentage", sa.Float(), nullable=False, server_default="0.005"),
        sa.Column("days_overdue", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("reclassified_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("previous_classification", sa.String(length=1), nullable=True),
        sa.Column("reason", sa.String(length=50), nullable=False, server_default="initial_rating"),
        sa.CheckConstraint("loan_id IS NOT NULL OR card_id IS NOT NULL", name="ck_risk_has_target"),
    )
    op.create_index("ix_credit_risk_classifications_bank_id", "credit_risk_classifications", ["bank_id"])
    op.create_index("ix_risk_bank_classification", "credit_risk_classifications", ["bank_id", "classification"])

    op.create_table(
        "collaterals",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("bank_id", sa.Integer(), sa.ForeignKey("banks.id"), nullable=False),
        sa.Column("loan_id", sa.Integer(), sa.ForeignKey("loans.id"), nullable=False),
        sa.Column("type", sa.String(length=30), nullable=False, server_default="none"),
        sa.Column("description", sa.String(length=255), nullable=False, server_default=""),
        sa.Column("appraised_value", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("ltv_ratio", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="active"),
        sa.Column("executed_at", sa.DateTime(), nullable=True),
        sa.Column("recovery_amount", sa.Float(), nullable=True),
    )
    op.create_index("ix_collaterals_bank_id", "collaterals", ["bank_id"])
    op.create_index("ix_collateral_bank_status", "collaterals", ["bank_id", "status"])

    op.add_column("clients", sa.Column("behavioral_score", sa.Float(), nullable=True))
    op.add_column("clients", sa.Column("relationship_months", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("clients", sa.Column("products_count", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("clients", sa.Column("on_time_payments", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("clients", sa.Column("late_payments_count", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("clients", sa.Column("total_payments", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("clients", sa.Column("average_balance", sa.Float(), nullable=False, server_default="0.0"))
    op.add_column("clients", sa.Column("income_commitment_ratio", sa.Float(), nullable=False, server_default="0.0"))

    op.add_column("credit_committee_cases", sa.Column("authority_level", sa.String(length=20), nullable=True))
    op.add_column("credit_committee_cases", sa.Column("income_commitment", sa.Float(), nullable=True))
    op.add_column("credit_committee_cases", sa.Column("total_debt", sa.Float(), nullable=True))
    op.add_column("credit_committee_cases", sa.Column("payment_capacity", sa.Float(), nullable=True))
    op.add_column("credit_committee_cases", sa.Column("collateral_id", sa.Integer(), nullable=True))
    op.add_column("credit_committee_cases", sa.Column("provision_impact", sa.Float(), nullable=True))
    op.add_column("credit_committee_cases", sa.Column("risk_classification", sa.String(length=1), nullable=True))
    op.add_column("credit_committee_cases", sa.Column("parecer_tecnico", sa.Text(), nullable=True))
    op.add_column("credit_committee_cases", sa.Column("analyst_employee_id", sa.Integer(), nullable=True))
    op.add_column("credit_committee_cases", sa.Column("reviewer_employee_id", sa.Integer(), nullable=True))
    op.create_foreign_key(None, "credit_committee_cases", "collaterals", ["collateral_id"], ["id"])
    op.create_foreign_key(None, "credit_committee_cases", "employees", ["analyst_employee_id"], ["id"])
    op.create_foreign_key(None, "credit_committee_cases", "employees", ["reviewer_employee_id"], ["id"])

    op.add_column("daily_profit_snapshots", sa.Column("provision_expense", sa.Float(), nullable=False, server_default="0.0"))
    op.add_column("daily_profit_snapshots", sa.Column("total_provision", sa.Float(), nullable=False, server_default="0.0"))
    op.add_column("daily_profit_snapshots", sa.Column("collateral_recovery", sa.Float(), nullable=False, server_default="0.0"))

    op.alter_column("clients", "relationship_months", server_default=None)
    op.alter_column("clients", "products_count", server_default=None)
    op.alter_column("clients", "on_time_payments", server_default=None)
    op.alter_column("clients", "late_payments_count", server_default=None)
    op.alter_column("clients", "total_payments", server_default=None)
    op.alter_column("clients", "average_balance", server_default=None)
    op.alter_column("clients", "income_commitment_ratio", server_default=None)
    op.alter_column("daily_profit_snapshots", "provision_expense", server_default=None)
    op.alter_column("daily_profit_snapshots", "total_provision", server_default=None)
    op.alter_column("daily_profit_snapshots", "collateral_recovery", server_default=None)


def downgrade() -> None:
    op.drop_column("daily_profit_snapshots", "collateral_recovery")
    op.drop_column("daily_profit_snapshots", "total_provision")
    op.drop_column("daily_profit_snapshots", "provision_expense")

    op.drop_constraint(None, "credit_committee_cases", type_="foreignkey")
    op.drop_constraint(None, "credit_committee_cases", type_="foreignkey")
    op.drop_constraint(None, "credit_committee_cases", type_="foreignkey")
    op.drop_column("credit_committee_cases", "reviewer_employee_id")
    op.drop_column("credit_committee_cases", "analyst_employee_id")
    op.drop_column("credit_committee_cases", "parecer_tecnico")
    op.drop_column("credit_committee_cases", "risk_classification")
    op.drop_column("credit_committee_cases", "provision_impact")
    op.drop_column("credit_committee_cases", "collateral_id")
    op.drop_column("credit_committee_cases", "payment_capacity")
    op.drop_column("credit_committee_cases", "total_debt")
    op.drop_column("credit_committee_cases", "income_commitment")
    op.drop_column("credit_committee_cases", "authority_level")

    op.drop_column("clients", "income_commitment_ratio")
    op.drop_column("clients", "average_balance")
    op.drop_column("clients", "total_payments")
    op.drop_column("clients", "late_payments_count")
    op.drop_column("clients", "on_time_payments")
    op.drop_column("clients", "products_count")
    op.drop_column("clients", "relationship_months")
    op.drop_column("clients", "behavioral_score")

    op.drop_index("ix_collateral_bank_status", table_name="collaterals")
    op.drop_index("ix_collaterals_bank_id", table_name="collaterals")
    op.drop_table("collaterals")

    op.drop_index("ix_risk_bank_classification", table_name="credit_risk_classifications")
    op.drop_index("ix_credit_risk_classifications_bank_id", table_name="credit_risk_classifications")
    op.drop_table("credit_risk_classifications")
