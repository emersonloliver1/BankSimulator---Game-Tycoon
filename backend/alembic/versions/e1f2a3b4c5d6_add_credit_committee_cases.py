"""add credit committee cases

Revision ID: e1f2a3b4c5d6
Revises: d9f0e1a2b3c4
Create Date: 2026-03-11 12:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "e1f2a3b4c5d6"
down_revision: Union[str, None] = "d9f0e1a2b3c4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "credit_committee_cases",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("session_id", sa.Integer(), sa.ForeignKey("game_sessions.id"), nullable=False),
        sa.Column("bank_id", sa.Integer(), sa.ForeignKey("banks.id"), nullable=False),
        sa.Column("client_id", sa.Integer(), sa.ForeignKey("clients.id"), nullable=False),
        sa.Column("demand_type", sa.String(length=40), nullable=False),
        sa.Column("product_type", sa.String(length=40), nullable=False),
        sa.Column("person_type", sa.String(length=2), nullable=False, server_default="pf"),
        sa.Column("status", sa.String(length=40), nullable=False),
        sa.Column("submitted_day", sa.Integer(), nullable=False),
        sa.Column("submitted_period", sa.String(length=20), nullable=False),
        sa.Column("resolved_day", sa.Integer(), nullable=True),
        sa.Column("requested_terms", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("recommended_terms", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("metrics_snapshot", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("reasons", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("committee_score", sa.Float(), nullable=False, server_default="0"),
        sa.Column("hard_veto", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("execution_result", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("resolved_at", sa.DateTime(), nullable=True),
    )
    op.create_index("ix_credit_committee_cases_session_id", "credit_committee_cases", ["session_id"])
    op.create_index("ix_credit_committee_cases_bank_id", "credit_committee_cases", ["bank_id"])
    op.create_index("ix_credit_committee_cases_client_id", "credit_committee_cases", ["client_id"])
    op.create_index("ix_credit_committee_cases_status", "credit_committee_cases", ["status"])


def downgrade() -> None:
    op.drop_index("ix_credit_committee_cases_status", table_name="credit_committee_cases")
    op.drop_index("ix_credit_committee_cases_client_id", table_name="credit_committee_cases")
    op.drop_index("ix_credit_committee_cases_bank_id", table_name="credit_committee_cases")
    op.drop_index("ix_credit_committee_cases_session_id", table_name="credit_committee_cases")
    op.drop_table("credit_committee_cases")
