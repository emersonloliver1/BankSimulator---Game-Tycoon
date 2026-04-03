from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.engine.client_generator import (
    generate_address,
    generate_brazilian_name,
    generate_cpf,
)
from app.engine.accounting import increase_deposit_liabilities
from app.engine.account_utils import generate_account_number
from app.engine.competitors import seed_competitors
from app.engine.credit_cards import issue_credit_card
from app.engine.goals import generate_weekly_goals
from app.models.bank import Agency, Bank
from app.models.client import Account, Client
from app.models.game import GameSession
from app.models.loan import Loan, Product
from app.models.policy import BankPolicy
from app.engine.loan_payments import create_payment_schedule


def seed_session_basics(db: Session, bank: Bank, session: GameSession) -> Agency:
    agency = Agency(bank_id=bank.id, name="Matriz", location="Sao Paulo - Centro", level=1, max_tellers=3)
    db.add(agency)
    db.flush()

    products = [
        Product(bank_id=bank.id, name="Conta Corrente", product_type="checking_account", interest_rate=0.0, commission=25.0, min_credit_score=0, min_income=0.0),
        Product(bank_id=bank.id, name="Poupanca", product_type="savings_account", interest_rate=0.0, commission=20.0, min_credit_score=0, min_income=0.0),
        Product(bank_id=bank.id, name="Credito Pessoal", product_type="personal_loan", interest_rate=25.0, commission=180.0, min_credit_score=520, min_income=1_800.0),
        Product(bank_id=bank.id, name="Consignado", product_type="payroll_loan", interest_rate=15.0, commission=220.0, min_credit_score=600, min_income=2_200.0),
        Product(bank_id=bank.id, name="Seguro Vida", product_type="insurance", interest_rate=0.0, commission=50.0, min_credit_score=0, min_income=0.0),
        Product(bank_id=bank.id, name="Cartao de Credito", product_type="credit_card", interest_rate=12.0, commission=65.0, min_credit_score=450, min_income=1_200.0, annual_fee=0.0),
        Product(bank_id=bank.id, name="CDB Pos-Fixado", product_type="cdb", interest_rate=0.0, commission=0.0, min_credit_score=0, min_income=1_500.0),
        Product(bank_id=bank.id, name="Financiamento Imobiliário", product_type="mortgage", interest_rate=12.0, commission=2_500.0, min_credit_score=700, min_income=8_000.0),
        Product(bank_id=bank.id, name="Capital de Giro", product_type="working_capital", interest_rate=28.0, commission=500.0, min_credit_score=600, min_income=15_000.0),
        Product(bank_id=bank.id, name="Previdência Privada", product_type="pension", interest_rate=0.0, commission=100.0, min_credit_score=0, min_income=3_000.0),
    ]

    income = 4500.0
    initial_client = Client(
        game_session_id=session.id,
        name=generate_brazilian_name(),
        person_type="pf",
        cpf=generate_cpf(),
        address=generate_address(),
        income=income,
        actual_income=income,
        income_verified=True,
        credit_score=680,
        risk_profile="medium",
        satisfaction=70,
        demand_type="deposit",
        demand_details={"amount": 500.0},
        status="waiting",
        patience=90,
        session_day=1,
        session_period="morning",
        internal_score=55,
        is_bank_client=True,
        bank_id=bank.id,
        relationship_start=datetime.now(UTC).replace(tzinfo=None),
    )

    policy = BankPolicy(bank_id=bank.id)

    goals = generate_weekly_goals(session)
    db.add_all(products + goals + [policy, initial_client])
    db.flush()

    seeded_account = Account(
        client_id=initial_client.id,
        agency_id=agency.id,
        account_type="checking",
        account_number=generate_account_number(db, agency.id),
        balance=2_000.0,
    )
    db.add(seeded_account)
    increase_deposit_liabilities(bank, seeded_account.balance)

    seeded_loan = Loan(
        client_id=initial_client.id,
        product_id=products[2].id,
        agency_id=agency.id,
        amount=8_000.0,
        interest_rate=products[2].interest_rate,
        term_months=12,
        monthly_payment=760.0,
        status="active",
        payments_made=2,
        missed_payments=1,
        remaining_balance=6_480.0,
    )
    db.add(seeded_loan)
    db.flush()
    create_payment_schedule(db, seeded_loan, 0)
    for payment in seeded_loan.payments[:2]:
        payment.status = "paid"
        payment.paid_day = payment.due_day
    if len(seeded_loan.payments) > 2:
        seeded_loan.payments[2].status = "missed"

    issue_credit_card(
        db,
        client=initial_client,
        product=products[5],
        agency_id=agency.id,
        current_day=1,
        credit_limit=4_500.0,
        used_amount=900.0,
        bank=bank,
    )

    # Seed AI competitor banks
    seed_competitors(db, session)

    return agency
