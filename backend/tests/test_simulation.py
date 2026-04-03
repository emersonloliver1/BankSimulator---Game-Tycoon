from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.loan_payments import process_daily_payments
from app.engine.loan_payments import process_automatic_collection
from app.engine.simulation import advance_period, end_of_day_summary, evaluate_loan_request, get_session_state, process_client_service, start_new_session
from app.models.bank import Agency, Bank
from app.models.client import Client
from app.models.game import GameSession
from app.models.loan import Loan, LoanPayment, Product
from app.models.policy import BankPolicy


def test_session_flow_and_loan_processing(db_session: Session) -> None:
    session = start_new_session(db_session, mode="career", player_role="teller", bank_name="Banco Teste")
    state = get_session_state(db_session, session.id)

    assert state["bank"]["name"] == "Banco Teste"
    assert state["queue"]

    first_client_id = state["queue"][0]["id"]
    service_result = process_client_service(
        db_session,
        session.id,
        first_client_id,
        {"type": "open_account", "account_type": "checking", "initial_deposit": 250.0},
    )
    assert service_result["success"] is True
    assert service_result["revenue"] == 25.0

    session = db_session.get(type(session), session.id)
    assert session is not None
    afternoon_state = advance_period(db_session, session.id)
    assert afternoon_state["session"]["current_period"] == "afternoon"

    analyst_client = Client(
        game_session_id=session.id,
        name="Cliente Premium",
        income=15000.0,
        credit_score=860,
        risk_profile="low",
        satisfaction=60,
        demand_type="loan_request",
        demand_details={"amount": 20000.0, "term_months": 24},
        status="waiting",
        patience=100,
        session_day=session.current_day,
        session_period=session.current_period,
    )
    db_session.add(analyst_client)
    db_session.commit()
    db_session.refresh(analyst_client)

    product = db_session.scalar(select(Product).where(Product.product_type == "personal_loan"))
    assert product is not None

    evaluation = evaluate_loan_request(db_session, analyst_client.id, product.id, 20000.0, 24)
    assert evaluation["approved"] is True
    loan_result = process_client_service(
        db_session,
        session.id,
        analyst_client.id,
        {"type": "approve_loan", "product_id": product.id, "amount": 20000.0, "term": 24},
    )
    assert loan_result["success"] is True
    assert loan_result["loan_id"] is not None
    assert db_session.get(Loan, loan_result["loan_id"]) is not None

    end_state = advance_period(db_session, session.id)
    # afternoon now advances straight to next day's morning (no more end_of_day)
    assert end_state["session"]["current_period"] == "morning"
    assert end_state["summary"] is not None
    assert end_state["summary"]["clients_served"] >= 1
    assert end_state["summary"]["revenue"] > 0


def test_process_automatic_collection_uses_company_efficiency(monkeypatch, db_session: Session) -> None:
    session = start_new_session(db_session, mode="career", player_role="analyst", bank_name="Banco Cobranca")
    product = db_session.scalar(select(Product).where(Product.product_type == "personal_loan"))
    assert product is not None

    client = Client(
        game_session_id=session.id,
        name="Cliente Inadimplente",
        income=9_000.0,
        credit_score=720,
        risk_profile="medium",
        satisfaction=55,
        demand_type="loan_request",
        demand_details={"amount": 12_000.0, "term_months": 24},
        status="served",
        patience=70,
        session_day=1,
        session_period="morning",
    )
    db_session.add(client)
    db_session.commit()
    db_session.refresh(client)

    service_result = process_client_service(
        db_session,
        session.id,
        client.id,
        {"type": "approve_loan", "product_id": product.id, "amount": 12_000.0, "term": 24, "rate": product.interest_rate},
    )
    stored_loan = db_session.get(Loan, service_result["loan_id"])
    assert stored_loan is not None

    missed_payment = stored_loan.payments[0]
    missed_payment.status = "missed"
    stored_loan.missed_payments = 1
    stored_loan.status = "overdue"

    bank = session.bank
    bank.has_collection_dept = True
    bank.collection_dept_cost = 100.0
    bank.collection_company_efficiency = 0.1
    db_session.commit()

    low_values = iter([0.0, 0.5])
    monkeypatch.setattr("app.engine.loan_payments.random.random", lambda: next(low_values, 0.5))
    low_result = process_automatic_collection(db_session, bank.id, current_day=2)

    assert low_result["charged"] == 0
    assert low_result["recovered"] == 0.0
    assert missed_payment.status == "missed"

    bank.collection_company_efficiency = 0.9
    db_session.commit()

    high_values = iter([0.0, 0.5])
    monkeypatch.setattr("app.engine.loan_payments.random.random", lambda: next(high_values, 0.5))
    high_result = process_automatic_collection(db_session, bank.id, current_day=2)

    assert high_result["charged"] >= 1
    assert high_result["recovered"] >= missed_payment.amount
    assert missed_payment.status == "late_paid"


def test_late_fee_accrual_on_overdue_payment(monkeypatch, db_session: Session) -> None:
    bank = Bank(name="Test Bank", capital=500_000.0, reputation=80, valuation=1_000_000.0)
    db_session.add(bank)
    db_session.flush()

    agency = Agency(bank_id=bank.id, name="HQ", location="SP", level=1, max_tellers=3)
    db_session.add(agency)
    db_session.flush()

    session = GameSession(
        bank_id=bank.id,
        user_id=1,
        mode="career",
        player_role="analyst",
        current_day=10,
        current_period="morning",
        economic_scenario="stable",
        selic_rate=12.0,
    )
    db_session.add(session)
    db_session.flush()

    product = Product(
        bank_id=bank.id,
        name="Pessoal",
        product_type="personal_loan",
        interest_rate=25.0,
        commission=100.0,
    )
    db_session.add(product)
    db_session.flush()

    client = Client(
        game_session_id=session.id,
        name="Test Client",
        cpf="12345678901",
        income=5000.0,
        actual_income=5000.0,
        credit_score=700,
        risk_profile="low",
        satisfaction=80,
        demand_type="loan",
        status="served",
        patience=100,
        session_day=1,
        session_period="morning",
        internal_score=60,
    )
    db_session.add(client)
    db_session.flush()

    loan = Loan(
        client_id=client.id,
        product_id=product.id,
        agency_id=agency.id,
        amount=10_000.0,
        interest_rate=25.0,
        term_months=12,
        monthly_payment=950.0,
        status="active",
        remaining_balance=10_000.0,
    )
    db_session.add(loan)
    db_session.flush()

    payment = LoanPayment(
        loan_id=loan.id,
        installment_number=1,
        amount=950.0,
        status="pending",
        due_day=5,
    )
    db_session.add(payment)

    policy = BankPolicy(bank_id=bank.id, late_fee_rate=1.5, late_penalty_pct=2.0)
    db_session.add(policy)
    db_session.commit()

    initial_capital = bank.capital
    monkeypatch.setattr("app.engine.loan_payments.random.random", lambda: 0.99)

    result = process_daily_payments(db_session, bank.id, 10, "stable", 12.0)

    db_session.refresh(payment)
    db_session.refresh(bank)

    assert payment.status in {"paid", "late_paid"}
    assert payment.late_interest_accrued > 0
    assert result.get("late_fee_revenue", 0.0) > 0
    assert bank.capital > initial_capital + payment.amount


def test_special_credit_actions_do_not_fall_back_to_generic_loans(db_session: Session) -> None:
    session = start_new_session(db_session, mode="career", player_role="manager", bank_name="Banco Especial")

    mortgage_client = Client(
        game_session_id=session.id,
        name="Cliente Imovel",
        income=25_000.0,
        credit_score=860,
        risk_profile="low",
        satisfaction=70,
        demand_type="request_mortgage",
        demand_details={"property_value": 500_000.0, "down_payment": 150_000.0, "term_months": 240},
        status="waiting",
        patience=100,
        session_day=session.current_day,
        session_period=session.current_period,
    )
    working_capital_client = Client(
        game_session_id=session.id,
        name="Cliente Giro",
        income=30_000.0,
        credit_score=820,
        risk_profile="low",
        satisfaction=72,
        demand_type="request_working_capital",
        demand_details={"amount": 80_000.0, "term_months": 12},
        status="waiting",
        patience=100,
        session_day=session.current_day,
        session_period=session.current_period,
    )
    db_session.add_all([mortgage_client, working_capital_client])
    db_session.commit()
    db_session.refresh(mortgage_client)
    db_session.refresh(working_capital_client)

    mortgage_product = db_session.scalar(select(Product).where(Product.product_type == "mortgage"))
    working_capital_product = db_session.scalar(select(Product).where(Product.product_type == "working_capital"))
    assert mortgage_product is not None
    assert working_capital_product is not None

    mortgage_result = process_client_service(
        db_session,
        session.id,
        mortgage_client.id,
        {
            "type": "approve_mortgage",
            "product_id": mortgage_product.id,
            "property_value": 500_000.0,
            "down_payment": 150_000.0,
            "term_months": 240,
            "amortization_type": "SAC",
        },
    )
    working_capital_result = process_client_service(
        db_session,
        session.id,
        working_capital_client.id,
        {
            "type": "approve_working_capital",
            "product_id": working_capital_product.id,
            "amount": 80_000.0,
            "term_months": 12,
        },
    )

    assert mortgage_result["success"] is True
    assert mortgage_result["product_type"] == "mortgage"
    assert mortgage_result["loan_id"] is not None

    assert working_capital_result["success"] is True
    assert working_capital_result["product_type"] == "working_capital"
    assert working_capital_result["loan_id"] is not None

    mortgage_loan = db_session.get(Loan, mortgage_result["loan_id"])
    working_capital_loan = db_session.get(Loan, working_capital_result["loan_id"])
    assert mortgage_loan is not None
    assert working_capital_loan is not None
    assert mortgage_loan.product_id == mortgage_product.id
    assert working_capital_loan.product_id == working_capital_product.id


def test_mortgage_approval_changes_capital_by_financed_amount_plus_fees(db_session: Session) -> None:
    session = start_new_session(db_session, mode="career", player_role="manager", bank_name="Banco Capital")

    mortgage_client = Client(
        game_session_id=session.id,
        name="Cliente Capital Imovel",
        income=24_000.0,
        credit_score=880,
        risk_profile="low",
        satisfaction=75,
        demand_type="request_mortgage",
        demand_details={"property_value": 500_000.0, "down_payment": 150_000.0, "term_months": 240},
        status="waiting",
        patience=100,
        session_day=session.current_day,
        session_period=session.current_period,
    )
    db_session.add(mortgage_client)
    db_session.commit()
    db_session.refresh(mortgage_client)

    mortgage_product = db_session.scalar(select(Product).where(Product.product_type == "mortgage"))
    assert mortgage_product is not None

    initial_capital = session.bank.capital
    result = process_client_service(
        db_session,
        session.id,
        mortgage_client.id,
        {
            "type": "approve_mortgage",
            "product_id": mortgage_product.id,
            "property_value": 500_000.0,
            "down_payment": 150_000.0,
            "term_months": 240,
            "amortization_type": "SAC",
        },
    )

    assert result["success"] is True

    db_session.refresh(session.bank)
    financed_amount = 350_000.0
    expected_capital = round(initial_capital - financed_amount + 2_500.0 + mortgage_product.commission, 2)
    assert session.bank.capital == expected_capital
