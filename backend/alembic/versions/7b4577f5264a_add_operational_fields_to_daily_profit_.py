"""add_operational_fields_to_daily_profit_snapshot

Revision ID: 7b4577f5264a
Revises: 86cf18b20350
Create Date: 2026-03-07 20:19:32.242923

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa



# revision identifiers, used by Alembic.
revision: str = '7b4577f5264a'
down_revision: Union[str, None] = '86cf18b20350'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('daily_profit_snapshots', sa.Column('clients_served', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('daily_profit_snapshots', sa.Column('clients_left_angry', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('daily_profit_snapshots', sa.Column('service_revenue', sa.Float(), nullable=False, server_default='0'))
    op.add_column('daily_profit_snapshots', sa.Column('average_satisfaction', sa.Float(), nullable=False, server_default='0'))
    op.add_column('daily_profit_snapshots', sa.Column('active_loans', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('daily_profit_snapshots', sa.Column('default_risk_average', sa.Float(), nullable=False, server_default='0'))
    op.add_column('daily_profit_snapshots', sa.Column('missed_payments', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('daily_profit_snapshots', sa.Column('defaulted_loans', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('daily_profit_snapshots', sa.Column('paid_off_loans', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('daily_profit_snapshots', sa.Column('collection_recovered', sa.Float(), nullable=False, server_default='0'))
    op.add_column('daily_profit_snapshots', sa.Column('card_revenue', sa.Float(), nullable=False, server_default='0'))
    op.add_column('daily_profit_snapshots', sa.Column('overdue_cards', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('daily_profit_snapshots', sa.Column('defaulted_cards', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('daily_profit_snapshots', sa.Column('defaulted_loan_amount', sa.Float(), nullable=False, server_default='0'))
    op.add_column('daily_profit_snapshots', sa.Column('defaulted_card_amount', sa.Float(), nullable=False, server_default='0'))
    op.add_column('daily_profit_snapshots', sa.Column('salary_expense', sa.Float(), nullable=False, server_default='0'))


def downgrade() -> None:
    op.drop_column('daily_profit_snapshots', 'salary_expense')
    op.drop_column('daily_profit_snapshots', 'defaulted_card_amount')
    op.drop_column('daily_profit_snapshots', 'defaulted_loan_amount')
    op.drop_column('daily_profit_snapshots', 'defaulted_cards')
    op.drop_column('daily_profit_snapshots', 'overdue_cards')
    op.drop_column('daily_profit_snapshots', 'card_revenue')
    op.drop_column('daily_profit_snapshots', 'collection_recovered')
    op.drop_column('daily_profit_snapshots', 'paid_off_loans')
    op.drop_column('daily_profit_snapshots', 'defaulted_loans')
    op.drop_column('daily_profit_snapshots', 'missed_payments')
    op.drop_column('daily_profit_snapshots', 'default_risk_average')
    op.drop_column('daily_profit_snapshots', 'active_loans')
    op.drop_column('daily_profit_snapshots', 'average_satisfaction')
    op.drop_column('daily_profit_snapshots', 'service_revenue')
    op.drop_column('daily_profit_snapshots', 'clients_left_angry')
    op.drop_column('daily_profit_snapshots', 'clients_served')
