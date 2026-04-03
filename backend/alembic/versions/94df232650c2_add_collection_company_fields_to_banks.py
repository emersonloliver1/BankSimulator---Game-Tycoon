"""add collection company fields to banks

Revision ID: 94df232650c2
Revises: 80bfc72d4bac
Create Date: 2026-03-07 14:53:15.489812

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa



# revision identifiers, used by Alembic.
revision: str = '94df232650c2'
down_revision: Union[str, None] = '80bfc72d4bac'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("banks", sa.Column("collection_company_name", sa.String(length=100), nullable=True))
    op.add_column(
        "banks",
        sa.Column("collection_company_efficiency", sa.Float(), nullable=False, server_default=sa.text("0.5")),
    )
    op.alter_column("banks", "collection_company_efficiency", server_default=None)


def downgrade() -> None:
    op.drop_column("banks", "collection_company_efficiency")
    op.drop_column("banks", "collection_company_name")
