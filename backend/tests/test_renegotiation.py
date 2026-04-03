from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.credit_cards import issue_credit_card
from app.engine.loan_payments import process_automatic_collection
from app.engine.simulation import process_client_service, start_new_session
from app.models.client import Account, Client
from app.models.game import GameSession
from app.models.loan import CreditCardAccount, Loan, Product
from app.models.renegotiation import RenegotiationCase


def test_loan_renegotiation_preview_and_submit(client, db_session: Session) -> None:
    response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "analyst", "bank_name": "Banco Renegocia"},
    )
    assert response.status_code == 200
    session_id = response.json()["session"]["id"]

    target_client = Client(
        game_session_id=session_id,
        name="Cliente Atrasado",
        income=12000.0,
        credit_score=760,
        internal_score=78,
        risk_profile="medium",
        satisfaction=82,
        demand_type="loan_request",
        demand_details={"amount": 20000.0, "term_months": 24},
        status="served",
        patience=100,
        session_day=1,
        session_period="morning",
        is_bank_client=True,
    )
    db_session.add(target_client)
    db_session.commit()
    db_session.refresh(target_client)

    product = db_session.scalar(select(Product).where(Product.product_type == "personal_loan"))
    assert product is not None

    process_client_service(
        db_session,
        session_id,
        target_client.id,
        {"type": "approve_loan", "product_id": product.id, "amount": 20000.0, "term": 24, "rate": product.interest_rate},
    )
    loan = db_session.scalar(select(Loan).where(Loan.client_id == target_client.id).order_by(Loan.id.desc()))
    assert loan is not None

    loan.status = "overdue"
    loan.missed_payments = 2
    loan.payments[0].status = "missed"
    loan.payments[0].late_interest_accrued = 180.0
    loan.payments[1].status = "missed"
    loan.payments[1].late_interest_accrued = 120.0
    db_session.commit()

    preview_response = client.get(f"/api/game/{session_id}/loan/{loan.id}/renegotiation/preview")
    assert preview_response.status_code == 200
    preview = preview_response.json()
    assert preview["eligible"] is True
    assert preview["recommended_offer_key"] == "equilibrada"
    assert len(preview["offers"]) == 3

    submit_response = client.post(
        f"/api/game/{session_id}/loan/{loan.id}/renegotiation/submit",
        json={"offer_key": "equilibrada"},
    )
    assert submit_response.status_code == 200
    submit_payload = submit_response.json()
    assert submit_payload["success"] is True
    assert "accepted" in submit_payload

    db_session.refresh(loan)
    cases = db_session.scalars(select(RenegotiationCase).where(RenegotiationCase.target_type == "loan")).all()
    assert len(cases) == 1
    if submit_payload["accepted"]:
        assert loan.status == "active"
        assert loan.missed_payments == 0
        assert any(payment.status == "restructured" for payment in loan.payments)
        assert submit_payload["applied_terms"] is not None
    else:
        assert loan.status == "overdue"
        assert submit_payload["applied_terms"] is None


def test_card_renegotiation_preview_and_submit(client, db_session: Session) -> None:
    response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "manager", "bank_name": "Banco Cartao"},
    )
    assert response.status_code == 200
    session_id = response.json()["session"]["id"]
    game_session = db_session.get(GameSession, session_id)
    assert game_session is not None
    agency = game_session.bank.agencies[0]

    portfolio_client = Client(
        game_session_id=session_id,
        bank_id=game_session.bank_id,
        is_bank_client=True,
        name="Cliente Fatura",
        income=9000.0,
        credit_score=710,
        internal_score=74,
        risk_profile="medium",
        satisfaction=80,
        demand_type="buy_card",
        demand_details={},
        status="served",
        patience=100,
        session_day=1,
        session_period="morning",
    )
    db_session.add(portfolio_client)
    db_session.flush()
    db_session.add(Account(client_id=portfolio_client.id, agency_id=agency.id, account_type="checking", balance=5000.0))
    db_session.flush()

    card_product = db_session.scalar(select(Product).where(Product.product_type == "credit_card"))
    assert card_product is not None

    card = issue_credit_card(
        db_session,
        client=portfolio_client,
        product=card_product,
        agency_id=agency.id,
        current_day=game_session.current_day,
        credit_limit=6000.0,
        used_amount=2400.0,
        bank=game_session.bank,
    )
    db_session.commit()

    card = db_session.get(CreditCardAccount, card.id)
    assert card is not None
    card.status = "overdue"
    invoice = card.invoices[0]
    invoice.status = "overdue"
    invoice.missed_cycles = 2
    invoice.late_interest_accrued = 160.0
    db_session.commit()

    preview_response = client.get(f"/api/game/{session_id}/card/{card.id}/renegotiation/preview")
    assert preview_response.status_code == 200
    preview = preview_response.json()
    assert preview["eligible"] is True
    assert preview["debt_amount"] > 0

    submit_response = client.post(
        f"/api/game/{session_id}/card/{card.id}/renegotiation/submit",
        json={"offer_key": "equilibrada"},
    )
    assert submit_response.status_code == 200
    payload = submit_response.json()
    assert payload["success"] is True

    db_session.refresh(card)
    cases = db_session.scalars(select(RenegotiationCase).where(RenegotiationCase.target_type == "card")).all()
    assert len(cases) == 1
    if payload["accepted"]:
        assert card.status == "active"
        assert any(invoice.status == "restructured" for invoice in card.invoices)


def test_automatic_collection_only_flags_renegotiation_opportunity(db_session: Session) -> None:
    session = start_new_session(db_session, mode="career", player_role="analyst", bank_name="Banco Oportunidade")
    product = db_session.scalar(select(Product).where(Product.product_type == "personal_loan"))
    assert product is not None

    client = Client(
        game_session_id=session.id,
        name="Cliente Em Oportunidade",
        income=10000.0,
        credit_score=680,
        internal_score=70,
        risk_profile="medium",
        satisfaction=68,
        demand_type="loan_request",
        demand_details={"amount": 12000.0, "term_months": 18},
        status="served",
        patience=100,
        session_day=1,
        session_period="morning",
    )
    db_session.add(client)
    db_session.commit()
    db_session.refresh(client)

    result = process_client_service(
        db_session,
        session.id,
        client.id,
        {"type": "approve_loan", "product_id": product.id, "amount": 12000.0, "term": 18, "rate": product.interest_rate},
    )
    loan = db_session.get(Loan, result["loan_id"])
    assert loan is not None
    original_term = loan.term_months

    loan.status = "overdue"
    loan.missed_payments = 2
    loan.payments[0].status = "missed"
    db_session.commit()

    session.bank.has_collection_dept = True
    session.bank.collection_dept_cost = 100.0
    db_session.commit()

    collection_result = process_automatic_collection(db_session, session.bank_id, current_day=2)

    db_session.refresh(loan)
    assert collection_result["renegotiated"] == 0
    assert collection_result["opportunities"] >= 1
    assert loan.term_months == original_term
    assert loan.status == "overdue"
