"""merge_treasury_and_transactions_heads

Revision ID: 3f5e7d9c1b2a
Revises: 1d7a4c9f0e11, 2a4b6c8d9e0f
Create Date: 2026-03-21 21:10:00.000000

"""
from typing import Sequence, Union


# revision identifiers, used by Alembic.
revision: str = "3f5e7d9c1b2a"
down_revision: Union[str, tuple[str, str], None] = ("1d7a4c9f0e11", "2a4b6c8d9e0f")
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
