"""add bank_transactions table

Revision ID: 1d7a4c9f0e11
Revises: 80bfc72d4bac
Create Date: 2026-03-18 09:05:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "1d7a4c9f0e11"
down_revision: Union[str, None] = "80bfc72d4bac"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "bank_transactions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("game_session_id", sa.Integer(), nullable=False),
        sa.Column("bank_id", sa.Integer(), nullable=False),
        sa.Column("type", sa.String(length=20), nullable=False),
        sa.Column("category", sa.String(length=50), nullable=False),
        sa.Column("description", sa.String(length=255), nullable=False),
        sa.Column("amount", sa.Float(), nullable=False),
        sa.Column("day", sa.Integer(), nullable=False),
        sa.Column("period", sa.String(length=20), nullable=False),
        sa.Column("event_time", sa.DateTime(), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.ForeignKeyConstraint(["bank_id"], ["banks.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["game_session_id"], ["game_sessions.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_bank_transactions_bank_id"), "bank_transactions", ["bank_id"], unique=False)
    op.create_index(op.f("ix_bank_transactions_event_time"), "bank_transactions", ["event_time"], unique=False)
    op.create_index(op.f("ix_bank_transactions_game_session_id"), "bank_transactions", ["game_session_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_bank_transactions_game_session_id"), table_name="bank_transactions")
    op.drop_index(op.f("ix_bank_transactions_event_time"), table_name="bank_transactions")
    op.drop_index(op.f("ix_bank_transactions_bank_id"), table_name="bank_transactions")
    op.drop_table("bank_transactions")

