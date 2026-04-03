"""Add mega features: competitors, shareholders, prestige, advanced products

Revision ID: c4d5e6f7g8h9
Revises: b2c3d4e5f6a7
Create Date: 2026-03-09 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'c4d5e6f7g8h9'
down_revision: Union[str, None] = 'b2c3d4e5f6a7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # --- Bank: new shareholder fields ---
    op.add_column('banks', sa.Column('founder_shares_pct', sa.Float(), nullable=True, server_default='100.0'))
    op.add_column('banks', sa.Column('is_public', sa.Boolean(), nullable=True, server_default='false'))
    op.add_column('banks', sa.Column('ipo_week', sa.Integer(), nullable=True))

    # --- BankPolicy: new product policy fields ---
    op.add_column('bank_policies', sa.Column('min_score_mortgage', sa.Integer(), nullable=True, server_default='700'))
    op.add_column('bank_policies', sa.Column('min_income_mortgage', sa.Float(), nullable=True, server_default='8000.0'))
    op.add_column('bank_policies', sa.Column('min_score_working_capital', sa.Integer(), nullable=True, server_default='600'))
    op.add_column('bank_policies', sa.Column('min_income_working_capital', sa.Float(), nullable=True, server_default='15000.0'))
    op.add_column('bank_policies', sa.Column('mortgage_down_payment_pct', sa.Float(), nullable=True, server_default='20.0'))
    op.add_column('bank_policies', sa.Column('pension_admin_fee_pct', sa.Float(), nullable=True, server_default='2.0'))

    # --- DailyProfitSnapshot: new revenue fields ---
    op.add_column('daily_profit_snapshots', sa.Column('mortgage_revenue', sa.Float(), nullable=True, server_default='0.0'))
    op.add_column('daily_profit_snapshots', sa.Column('working_capital_revenue', sa.Float(), nullable=True, server_default='0.0'))
    op.add_column('daily_profit_snapshots', sa.Column('pension_admin_revenue', sa.Float(), nullable=True, server_default='0.0'))
    op.add_column('daily_profit_snapshots', sa.Column('dividend_paid', sa.Float(), nullable=True, server_default='0.0'))

    # --- Mortgage Details ---
    op.create_table(
        'mortgage_details',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('loan_id', sa.Integer(), sa.ForeignKey('loans.id', ondelete='CASCADE'), unique=True, index=True, nullable=False),
        sa.Column('property_value', sa.Float(), nullable=False),
        sa.Column('down_payment', sa.Float(), nullable=False),
        sa.Column('amortization_type', sa.String(10), nullable=False, server_default='SAC'),
        sa.Column('appraisal_fee', sa.Float(), nullable=False, server_default='2500.0'),
    )

    # --- Pension Funds ---
    op.create_table(
        'pension_funds',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('client_id', sa.Integer(), sa.ForeignKey('clients.id'), index=True, nullable=False),
        sa.Column('bank_id', sa.Integer(), sa.ForeignKey('banks.id'), index=True, nullable=False),
        sa.Column('product_id', sa.Integer(), sa.ForeignKey('products.id'), nullable=False),
        sa.Column('monthly_contribution', sa.Float(), nullable=False),
        sa.Column('admin_fee_pct', sa.Float(), nullable=False, server_default='2.0'),
        sa.Column('balance', sa.Float(), nullable=False, server_default='0.0'),
        sa.Column('total_contributed', sa.Float(), nullable=False, server_default='0.0'),
        sa.Column('started_day', sa.Integer(), nullable=False),
        sa.Column('maturity_day', sa.Integer(), nullable=False),
        sa.Column('status', sa.String(20), nullable=False, server_default='active'),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now()),
    )

    # --- Competitor Banks ---
    op.create_table(
        'competitor_banks',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('game_session_id', sa.Integer(), sa.ForeignKey('game_sessions.id'), index=True, nullable=False),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('brand_color', sa.String(20), nullable=False),
        sa.Column('strategy', sa.String(20), nullable=False),
        sa.Column('capital', sa.Float(), nullable=False, server_default='800000.0'),
        sa.Column('reputation', sa.Integer(), nullable=False, server_default='45'),
        sa.Column('market_share', sa.Float(), nullable=False, server_default='0.0'),
        sa.Column('base_loan_rate', sa.Float(), nullable=False, server_default='22.0'),
        sa.Column('base_card_fee', sa.Float(), nullable=False, server_default='15.0'),
        sa.Column('total_clients', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('total_loans', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('selic_sensitivity', sa.Float(), nullable=False, server_default='0.5'),
        sa.Column('risk_appetite', sa.Float(), nullable=False, server_default='0.5'),
        sa.Column('founded_week', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now()),
    )

    # --- Market Events ---
    op.create_table(
        'market_events',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('game_session_id', sa.Integer(), sa.ForeignKey('game_sessions.id'), index=True, nullable=False),
        sa.Column('week', sa.Integer(), nullable=False),
        sa.Column('event_type', sa.String(30), nullable=False),
        sa.Column('source_bank_id', sa.Integer(), sa.ForeignKey('competitor_banks.id'), nullable=True),
        sa.Column('title', sa.String(200), nullable=False),
        sa.Column('description', sa.String(500), nullable=False),
        sa.Column('effect', postgresql.JSON(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now()),
    )

    # --- Shareholders ---
    op.create_table(
        'shareholders',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('bank_id', sa.Integer(), sa.ForeignKey('banks.id'), index=True, nullable=False),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('shareholder_type', sa.String(20), nullable=False),
        sa.Column('shares_pct', sa.Float(), nullable=False),
        sa.Column('invested_amount', sa.Float(), nullable=False),
        sa.Column('expected_return_pct', sa.Float(), nullable=False),
        sa.Column('satisfaction', sa.Integer(), nullable=False, server_default='70'),
        sa.Column('patience', sa.Integer(), nullable=False, server_default='30'),
        sa.Column('joined_week', sa.Integer(), nullable=False),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now()),
    )

    # --- Share Transactions ---
    op.create_table(
        'share_transactions',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('bank_id', sa.Integer(), sa.ForeignKey('banks.id'), index=True, nullable=False),
        sa.Column('transaction_type', sa.String(20), nullable=False),
        sa.Column('shares_pct', sa.Float(), nullable=False, server_default='0.0'),
        sa.Column('amount', sa.Float(), nullable=False),
        sa.Column('counterparty', sa.String(100), nullable=False),
        sa.Column('week', sa.Integer(), nullable=False),
        sa.Column('day', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now()),
    )

    # --- Dividend Payments ---
    op.create_table(
        'dividend_payments',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('bank_id', sa.Integer(), sa.ForeignKey('banks.id'), index=True, nullable=False),
        sa.Column('week', sa.Integer(), nullable=False),
        sa.Column('total_amount', sa.Float(), nullable=False),
        sa.Column('per_share_amount', sa.Float(), nullable=False),
        sa.Column('paid_at', sa.DateTime(), server_default=sa.func.now()),
    )

    # --- Prestige Profiles ---
    op.create_table(
        'prestige_profiles',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id'), unique=True, index=True, nullable=False),
        sa.Column('prestige_level', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('total_banks_sold', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('total_value_sold', sa.Float(), nullable=False, server_default='0.0'),
        sa.Column('prestige_points', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('permanent_bonuses', postgresql.JSON(), nullable=True),
        sa.Column('unlocked_perks', postgresql.JSON(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now()),
    )

    # --- Prestige History ---
    op.create_table(
        'prestige_history',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id'), index=True, nullable=False),
        sa.Column('prestige_level', sa.Integer(), nullable=False),
        sa.Column('bank_name', sa.String(100), nullable=False),
        sa.Column('final_valuation', sa.Float(), nullable=False),
        sa.Column('final_reputation', sa.Integer(), nullable=False),
        sa.Column('weeks_played', sa.Integer(), nullable=False),
        sa.Column('points_earned', sa.Integer(), nullable=False),
        sa.Column('perks_chosen', postgresql.JSON(), nullable=True),
        sa.Column('sold_at', sa.DateTime(), server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_table('prestige_history')
    op.drop_table('prestige_profiles')
    op.drop_table('dividend_payments')
    op.drop_table('share_transactions')
    op.drop_table('shareholders')
    op.drop_table('market_events')
    op.drop_table('competitor_banks')
    op.drop_table('pension_funds')
    op.drop_table('mortgage_details')

    op.drop_column('daily_profit_snapshots', 'dividend_paid')
    op.drop_column('daily_profit_snapshots', 'pension_admin_revenue')
    op.drop_column('daily_profit_snapshots', 'working_capital_revenue')
    op.drop_column('daily_profit_snapshots', 'mortgage_revenue')

    op.drop_column('bank_policies', 'pension_admin_fee_pct')
    op.drop_column('bank_policies', 'mortgage_down_payment_pct')
    op.drop_column('bank_policies', 'min_income_working_capital')
    op.drop_column('bank_policies', 'min_score_working_capital')
    op.drop_column('bank_policies', 'min_income_mortgage')
    op.drop_column('bank_policies', 'min_score_mortgage')

    op.drop_column('banks', 'ipo_week')
    op.drop_column('banks', 'is_public')
    op.drop_column('banks', 'founder_shares_pct')
