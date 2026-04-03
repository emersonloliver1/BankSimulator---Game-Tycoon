"""add PF/PJ support to clients

Revision ID: d9f0e1a2b3c4
Revises: c4d5e6f7g8h9
Create Date: 2026-03-11 09:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "d9f0e1a2b3c4"
down_revision: Union[str, None] = "c4d5e6f7g8h9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("clients", sa.Column("person_type", sa.String(length=2), nullable=False, server_default="pf"))
    op.add_column("clients", sa.Column("cnpj", sa.String(length=18), nullable=True))
    op.add_column("clients", sa.Column("company_legal_name", sa.String(length=160), nullable=True))
    op.add_column("clients", sa.Column("trade_name", sa.String(length=160), nullable=True))
    op.add_column("clients", sa.Column("monthly_revenue", sa.Float(), nullable=True))
    op.add_column("clients", sa.Column("company_size", sa.String(length=20), nullable=True))
    op.add_column("clients", sa.Column("business_context", sa.JSON(), nullable=True))

    op.execute("UPDATE clients SET person_type = 'pf' WHERE person_type IS NULL")


def downgrade() -> None:
    op.drop_column("clients", "business_context")
    op.drop_column("clients", "company_size")
    op.drop_column("clients", "monthly_revenue")
    op.drop_column("clients", "trade_name")
    op.drop_column("clients", "company_legal_name")
    op.drop_column("clients", "cnpj")
    op.drop_column("clients", "person_type")
