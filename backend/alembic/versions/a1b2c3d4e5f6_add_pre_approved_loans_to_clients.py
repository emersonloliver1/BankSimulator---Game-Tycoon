"""add_pre_approved_loans_to_clients

Revision ID: a1b2c3d4e5f6
Revises: 36c3d3ee6f99
Create Date: 2026-03-08 01:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, None] = '36c3d3ee6f99'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('clients', sa.Column('pre_approved_loans', sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column('clients', 'pre_approved_loans')
