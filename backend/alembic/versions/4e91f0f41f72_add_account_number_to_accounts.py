"""add account number to accounts

Revision ID: 4e91f0f41f72
Revises: c1f4a8b2d9e7
Create Date: 2026-03-07 17:15:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "4e91f0f41f72"
down_revision: Union[str, None] = "c1f4a8b2d9e7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("accounts", sa.Column("account_number", sa.String(length=16), nullable=True))
    op.create_index("ix_accounts_account_number", "accounts", ["account_number"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_accounts_account_number", table_name="accounts")
    op.drop_column("accounts", "account_number")
