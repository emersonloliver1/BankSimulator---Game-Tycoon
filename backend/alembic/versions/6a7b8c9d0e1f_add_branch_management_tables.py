"""add_branch_management_tables

Revision ID: 6a7b8c9d0e1f
Revises: 4c6e8f0a1b2c
Create Date: 2026-03-21 18:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "6a7b8c9d0e1f"
down_revision: Union[str, None] = "4c6e8f0a1b2c"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "campaigns",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("bank_id", sa.Integer(), sa.ForeignKey("banks.id"), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("product_type", sa.String(length=50), nullable=False),
        sa.Column("bonus_description", sa.String(length=255), nullable=False, server_default=""),
        sa.Column("marketing_cost", sa.Float(), nullable=False, server_default="5000.0"),
        sa.Column("demand_multiplier", sa.Float(), nullable=False, server_default="1.5"),
        sa.Column("duration_days", sa.Integer(), nullable=False, server_default="5"),
        sa.Column("days_remaining", sa.Integer(), nullable=False, server_default="5"),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="active"),
        sa.Column("results", sa.Text(), nullable=False, server_default="{}"),
    )
    op.create_index("ix_campaigns_bank_id", "campaigns", ["bank_id"])

    op.create_table(
        "daily_briefings",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("session_id", sa.Integer(), sa.ForeignKey("game_sessions.id"), nullable=False),
        sa.Column("day", sa.Integer(), nullable=False),
        sa.Column("yesterday_summary", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("today_priorities", sa.Text(), nullable=False, server_default="[]"),
        sa.Column("staff_allocation", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("campaign_id", sa.Integer(), sa.ForeignKey("campaigns.id"), nullable=True),
        sa.UniqueConstraint("session_id", "day", name="uq_briefing_session_day"),
    )
    op.create_index("ix_daily_briefings_session_id", "daily_briefings", ["session_id"])

    op.create_table(
        "employee_targets",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("employee_id", sa.Integer(), sa.ForeignKey("employees.id"), nullable=False),
        sa.Column("week", sa.Integer(), nullable=False),
        sa.Column("target_type", sa.String(length=50), nullable=False),
        sa.Column("target_value", sa.Integer(), nullable=False, server_default="5"),
        sa.Column("current_progress", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("bonus_amount", sa.Float(), nullable=False, server_default="0.0"),
    )
    op.create_index("ix_employee_targets_employee_id", "employee_targets", ["employee_id"])
    op.create_index("ix_target_employee_week", "employee_targets", ["employee_id", "week"])

    op.add_column("employees", sa.Column("specialization", sa.String(length=30), nullable=True))
    op.add_column("employees", sa.Column("autonomous_actions_today", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("employees", sa.Column("errors_today", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("employees", sa.Column("clients_served_today", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("employees", sa.Column("revenue_generated_today", sa.Float(), nullable=False, server_default="0.0"))
    op.add_column("daily_profit_snapshots", sa.Column("campaign_cost", sa.Float(), nullable=False, server_default="0.0"))

    op.alter_column("campaigns", "bonus_description", server_default=None)
    op.alter_column("campaigns", "marketing_cost", server_default=None)
    op.alter_column("campaigns", "demand_multiplier", server_default=None)
    op.alter_column("campaigns", "duration_days", server_default=None)
    op.alter_column("campaigns", "days_remaining", server_default=None)
    op.alter_column("campaigns", "status", server_default=None)
    op.alter_column("campaigns", "results", server_default=None)
    op.alter_column("daily_briefings", "yesterday_summary", server_default=None)
    op.alter_column("daily_briefings", "today_priorities", server_default=None)
    op.alter_column("daily_briefings", "staff_allocation", server_default=None)
    op.alter_column("employee_targets", "target_value", server_default=None)
    op.alter_column("employee_targets", "current_progress", server_default=None)
    op.alter_column("employee_targets", "bonus_amount", server_default=None)
    op.alter_column("employees", "autonomous_actions_today", server_default=None)
    op.alter_column("employees", "errors_today", server_default=None)
    op.alter_column("employees", "clients_served_today", server_default=None)
    op.alter_column("employees", "revenue_generated_today", server_default=None)
    op.alter_column("daily_profit_snapshots", "campaign_cost", server_default=None)


def downgrade() -> None:
    op.drop_column("daily_profit_snapshots", "campaign_cost")
    op.drop_column("employees", "revenue_generated_today")
    op.drop_column("employees", "clients_served_today")
    op.drop_column("employees", "errors_today")
    op.drop_column("employees", "autonomous_actions_today")
    op.drop_column("employees", "specialization")

    op.drop_index("ix_target_employee_week", table_name="employee_targets")
    op.drop_index("ix_employee_targets_employee_id", table_name="employee_targets")
    op.drop_table("employee_targets")

    op.drop_index("ix_daily_briefings_session_id", table_name="daily_briefings")
    op.drop_table("daily_briefings")

    op.drop_index("ix_campaigns_bank_id", table_name="campaigns")
    op.drop_table("campaigns")
