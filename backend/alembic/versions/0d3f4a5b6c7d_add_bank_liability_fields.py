"""add bank liability fields

Revision ID: 0d3f4a5b6c7d
Revises: f2a3b4c5d6e7
Create Date: 2026-03-18 12:20:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "0d3f4a5b6c7d"
down_revision: Union[str, None] = "f2a3b4c5d6e7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("banks", sa.Column("deposit_liabilities", sa.Float(), nullable=False, server_default="0.0"))
    op.add_column("banks", sa.Column("cdb_liabilities", sa.Float(), nullable=False, server_default="0.0"))


def downgrade() -> None:
    op.drop_column("banks", "cdb_liabilities")
    op.drop_column("banks", "deposit_liabilities")
