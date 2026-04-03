"""add_employee_last_auto_served_at

Revision ID: 5e18d4b0d180
Revises: 4e91f0f41f72
Create Date: 2026-03-07 16:06:03.514796

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa



# revision identifiers, used by Alembic.
revision: str = "5e18d4b0d180"
down_revision: Union[str, None] = "4e91f0f41f72"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("employees", sa.Column("last_auto_served_at", sa.DateTime(), nullable=True))


def downgrade() -> None:
    op.drop_column("employees", "last_auto_served_at")
