from __future__ import annotations

import random

from sqlalchemy.orm import Session

from app.engine.client_generator import generate_brazilian_name
from app.engine.goals import generate_weekly_goals
from app.models.bank import Agency, Bank
from app.models.employee import Employee
from app.models.game import GameSession
from app.models.loan import Product


def seed_session_basics(db: Session, bank: Bank, session: GameSession) -> Agency:
    agency = Agency(bank_id=bank.id, name="Matriz", location="Sao Paulo - Centro", level=1, max_tellers=3)
    db.add(agency)
    db.flush()

    employees = [
        Employee(agency_id=agency.id, name=generate_brazilian_name(), role="teller", salary=3_200.0, skill=random.randint(48, 70), motivation=random.randint(65, 85)),
        Employee(agency_id=agency.id, name=generate_brazilian_name(), role="teller", salary=3_250.0, skill=random.randint(48, 70), motivation=random.randint(65, 85)),
        Employee(agency_id=agency.id, name=generate_brazilian_name(), role="analyst", salary=5_200.0, skill=random.randint(60, 78), motivation=random.randint(65, 85)),
    ]

    products = [
        Product(bank_id=bank.id, name="Conta Corrente", product_type="checking_account", interest_rate=0.0, commission=25.0, min_credit_score=0, min_income=0.0),
        Product(bank_id=bank.id, name="Poupanca", product_type="savings_account", interest_rate=0.0, commission=20.0, min_credit_score=0, min_income=0.0),
        Product(bank_id=bank.id, name="Credito Pessoal", product_type="personal_loan", interest_rate=25.0, commission=180.0, min_credit_score=520, min_income=1_800.0),
        Product(bank_id=bank.id, name="Consignado", product_type="payroll_loan", interest_rate=15.0, commission=220.0, min_credit_score=600, min_income=2_200.0),
        Product(bank_id=bank.id, name="Seguro Vida", product_type="insurance", interest_rate=0.0, commission=50.0, min_credit_score=0, min_income=0.0),
        Product(bank_id=bank.id, name="Cartao de Credito", product_type="credit_card", interest_rate=12.0, commission=65.0, min_credit_score=450, min_income=1_200.0),
    ]

    goals = generate_weekly_goals(session)
    db.add_all(employees + products + goals)
    db.flush()
    return agency
