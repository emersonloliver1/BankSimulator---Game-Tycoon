"""add_interbank_loans_table

Revision ID: b2c3d4e5f6a7
Revises: a1b2c3d4e5f6
Create Date: 2026-03-08 02:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b2c3d4e5f6a7'
down_revision: Union[str, None] = 'a1b2c3d4e5f6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('interbank_loans',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('bank_id', sa.Integer(), nullable=False),
        sa.Column('loan_type', sa.String(length=20), nullable=False),
        sa.Column('original_amount', sa.Float(), nullable=False),
        sa.Column('remaining_amount', sa.Float(), nullable=False),
        sa.Column('interest_rate', sa.Float(), nullable=False),
        sa.Column('daily_payment', sa.Float(), nullable=False, server_default='0'),
        sa.Column('term_days', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('days_remaining', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('total_interest_paid', sa.Float(), nullable=False, server_default='0'),
        sa.Column('status', sa.String(length=20), nullable=False, server_default='active'),
        sa.Column('created_at_day', sa.Integer(), nullable=False),
        sa.Column('created_at_week', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(['bank_id'], ['banks.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_interbank_loans_bank_id'), 'interbank_loans', ['bank_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_interbank_loans_bank_id'), table_name='interbank_loans')
    op.drop_table('interbank_loans')
