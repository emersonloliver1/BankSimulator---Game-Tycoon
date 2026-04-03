from __future__ import annotations

from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from app.models.client import Client
from app.models.game import GameSession


def test_game_session_endpoints(client, db_session: Session) -> None:
    response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "teller", "bank_name": "Banco API"},
    )
    assert response.status_code == 200

    payload = response.json()
    session_id = payload["session"]["id"]
    queue = payload["session"]["queue"]
    assert queue

    queue_response = client.get(f"/api/game/{session_id}/queue")
    assert queue_response.status_code == 200
    assert queue_response.json()["queue"]

    client_id = queue[0]["id"]
    serve_response = client.post(
        f"/api/game/{session_id}/serve/{client_id}",
        json={"type": "open_account", "account_type": "checking", "initial_deposit": 300.0},
    )
    assert serve_response.status_code == 200
    assert serve_response.json()["success"] is True

    bank_response = client.get(f"/api/game/{session_id}/bank")
    assert bank_response.status_code == 200
    assert bank_response.json()["name"] == "Banco API"

    employees_response = client.get(f"/api/game/{session_id}/employees")
    products_response = client.get(f"/api/game/{session_id}/products")
    goals_response = client.get(f"/api/game/{session_id}/goals")
    assert employees_response.status_code == 200
    assert products_response.status_code == 200
    assert goals_response.status_code == 200


def test_loan_endpoints(client, db_session: Session) -> None:
    response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "analyst", "bank_name": "Banco Credito"},
    )
    session_id = response.json()["session"]["id"]

    premium_client = Client(
        game_session_id=session_id,
        name="Cliente API Premium",
        income=18000.0,
        credit_score=890,
        risk_profile="low",
        satisfaction=65,
        demand_type="loan_request",
        demand_details={"amount": 30000.0, "term_months": 36},
        status="waiting",
        patience=100,
        session_day=1,
        session_period="morning",
    )
    db_session.add(premium_client)
    db_session.commit()
    db_session.refresh(premium_client)

    products = client.get(f"/api/game/{session_id}/products").json()["products"]
    loan_product = next(product for product in products if product["product_type"] == "personal_loan")

    evaluation_response = client.post(
        f"/api/game/{session_id}/loan/evaluate",
        json={"client_id": premium_client.id, "product_id": loan_product["id"], "amount": 30000.0, "term": 36},
    )
    assert evaluation_response.status_code == 200
    assert evaluation_response.json()["approved"] is True

    approve_response = client.post(
        f"/api/game/{session_id}/loan/approve",
        json={"client_id": premium_client.id, "product_id": loan_product["id"], "amount": 30000.0, "term": 36},
    )
    assert approve_response.status_code == 200
    assert approve_response.json()["loan"]["amount"] == 30000.0

    loans_response = client.get(f"/api/game/{session_id}/loans")
    assert loans_response.status_code == 200
    assert len(loans_response.json()["loans"]) >= 1


def test_registration_policy_product_and_portfolio_endpoints(client, db_session: Session) -> None:
    response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "manager", "bank_name": "Banco Cadastro"},
    )
    assert response.status_code == 200

    payload = response.json()
    session_id = payload["session"]["id"]
    queue = payload["session"]["queue"]
    target_client = next(client_item for client_item in queue if client_item["is_bank_client"] is False)
    client_id = target_client["id"]

    verify_response = client.post(f"/api/game/{session_id}/client/{client_id}/verify-income")
    assert verify_response.status_code == 200
    assert "verified_amount" in verify_response.json()

    serasim_response = client.post(f"/api/game/{session_id}/client/{client_id}/consult-serasim")
    assert serasim_response.status_code == 200
    assert 80 <= serasim_response.json()["score"] <= 980
    assert "consultation_meta" in serasim_response.json()
    assert "protocol" in serasim_response.json()["consultation_meta"]

    evaluate_response = client.post(f"/api/game/{session_id}/client/{client_id}/evaluate-registration")
    assert evaluate_response.status_code == 200
    assert "approved" in evaluate_response.json()
    assert "operational_context" in evaluate_response.json()
    assert "decision_breakdown" in evaluate_response.json()

    complete_response = client.post(
        f"/api/game/{session_id}/client/{client_id}/complete-registration",
        params={"approved": True},
    )
    assert complete_response.status_code == 200
    assert complete_response.json()["is_bank_client"] is True

    policy_response = client.get(f"/api/game/{session_id}/policy")
    assert policy_response.status_code == 200

    updated_policy_response = client.put(
        f"/api/game/{session_id}/policy",
        json={"min_score_credit_card": 470},
    )
    assert updated_policy_response.status_code == 200
    assert updated_policy_response.json()["min_score_credit_card"] == 470

    create_product_response = client.post(
        f"/api/game/{session_id}/product",
        json={
            "name": "Credito Plus",
            "product_type": "credit_card",
            "interest_rate": 9.5,
            "commission": 80,
            "min_credit_score": 500,
            "min_income": 2500,
            "is_active": True,
        },
    )
    assert create_product_response.status_code == 200
    product_id = create_product_response.json()["id"]

    update_product_response = client.put(
        f"/api/game/{session_id}/product/{product_id}",
        json={"commission": 95.0, "is_active": False},
    )
    assert update_product_response.status_code == 200
    assert update_product_response.json()["commission"] == 95.0
    assert update_product_response.json()["is_active"] is False

    portfolio_response = client.get(f"/api/game/{session_id}/portfolio")
    assert portfolio_response.status_code == 200
    assert portfolio_response.json()["total"] >= 2

    delete_product_response = client.delete(f"/api/game/{session_id}/product/{product_id}")
    assert delete_product_response.status_code == 200
    assert delete_product_response.json()["success"] is True


def test_portfolio_opportunities_endpoint_returns_ranked_offers(client, db_session: Session) -> None:
    register_response = client.post(
        "/api/auth/register",
        json={"email": "offers@test.com", "username": "offeruser", "password": "secret123"},
    )
    assert register_response.status_code == 200

    token = register_response.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "manager", "bank_name": "Banco Ofertas"},
        headers=headers,
    )
    assert response.status_code == 200

    session_id = response.json()["session"]["id"]
    session = db_session.get(GameSession, session_id)
    assert session is not None

    portfolio_client = Client(
        game_session_id=session_id,
        bank_id=session.bank_id,
        is_bank_client=True,
        name="Cliente Carteira Premium",
        person_type="pf",
        cpf="12345678901",
        income=22_000.0,
        credit_score=780,
        serasim_score=805,
        internal_score=84,
        risk_profile="low",
        satisfaction=86,
        demand_type="deposit",
        demand_details={},
        status="waiting",
        patience=100,
        session_day=1,
        session_period="morning",
        relationship_start=datetime.utcnow() - timedelta(days=240),
        personality="receptivo",
    )
    db_session.add(portfolio_client)
    db_session.commit()
    db_session.refresh(portfolio_client)

    opportunities_response = client.get(
        f"/api/game/{session_id}/portfolio/opportunities",
        headers=headers,
    )
    assert opportunities_response.status_code == 200

    payload = opportunities_response.json()
    assert payload["total"] >= 1

    opportunity = next(item for item in payload["opportunities"] if item["client_id"] == portfolio_client.id)
    assert opportunity["top_product"]["recommended"] is True
    assert opportunity["opportunity_score"] > 0
    assert 0 < opportunity["conversion_chance"] <= 1
    assert opportunity["expected_commission"] > 0
    assert opportunity["action_hint"]


def test_working_capital_requires_pj(client, db_session: Session) -> None:
    response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "manager", "bank_name": "Banco PJ"},
    )
    assert response.status_code == 200

    session_id = response.json()["session"]["id"]
    pf_client = Client(
        game_session_id=session_id,
        name="Cliente PF",
        person_type="pf",
        cpf="12345678901",
        income=20_000.0,
        credit_score=780,
        risk_profile="low",
        satisfaction=70,
        demand_type="request_working_capital",
        demand_details={"amount": 50_000.0, "term_months": 12},
        status="waiting",
        patience=100,
        session_day=1,
        session_period="morning",
    )
    db_session.add(pf_client)
    db_session.commit()
    db_session.refresh(pf_client)

    products = client.get(f"/api/game/{session_id}/products").json()["products"]
    wc_product = next(product for product in products if product["product_type"] == "working_capital")

    evaluation_response = client.post(
        f"/api/game/{session_id}/working-capital/evaluate",
        json={"client_id": pf_client.id, "product_id": wc_product["id"], "amount": 50_000.0, "term_months": 12},
    )
    assert evaluation_response.status_code == 400
    assert "pessoa juridica" in evaluation_response.json()["detail"].lower()


def test_loan_portfolio_and_proposal_endpoints(client, db_session: Session) -> None:
    response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "analyst", "bank_name": "Banco Carteira"},
    )
    assert response.status_code == 200

    session_id = response.json()["session"]["id"]
    premium_client = Client(
        game_session_id=session_id,
        name="Cliente Carteira",
        income=20_000.0,
        credit_score=900,
        risk_profile="low",
        satisfaction=70,
        demand_type="loan_request",
        demand_details={"amount": 25_000.0, "term_months": 24},
        status="waiting",
        patience=100,
        session_day=1,
        session_period="morning",
    )
    db_session.add(premium_client)
    db_session.commit()
    db_session.refresh(premium_client)

    proposal_response = client.post(f"/api/game/{session_id}/loan-proposal/{premium_client.id}")
    assert proposal_response.status_code == 200
    proposal_payload = proposal_response.json()
    assert proposal_payload["auto_proposal"]["amount"] >= 1000

    products = client.get(f"/api/game/{session_id}/products").json()["products"]
    loan_product = next(product for product in products if product["product_type"] == "personal_loan")
    approve_response = client.post(
        f"/api/game/{session_id}/loan/approve",
        json={
            "client_id": premium_client.id,
            "product_id": loan_product["id"],
            "amount": 25_000.0,
            "term": 24,
            "rate": 2.1,
        },
    )
    assert approve_response.status_code == 200
    loan_id = approve_response.json()["loan"]["id"]

    summary_response = client.get(f"/api/game/{session_id}/loan-portfolio")
    assert summary_response.status_code == 200
    summary_payload = summary_response.json()
    assert summary_payload["total_active_loans"] >= 1
    assert "total_profit" in summary_payload
    assert "loan_profit" in summary_payload
    assert "late_fee_profit" in summary_payload

    profit_history_response = client.get(f"/api/game/{session_id}/loan-portfolio/profit-history")
    assert profit_history_response.status_code == 200
    assert "snapshots" in profit_history_response.json()

    loans_response = client.get(f"/api/game/{session_id}/loan-portfolio/loans")
    assert loans_response.status_code == 200
    assert any(loan["id"] == loan_id for loan in loans_response.json()["loans"])

    cards_response = client.get(f"/api/game/{session_id}/loan-portfolio/cards")
    assert cards_response.status_code == 200
    assert "cards" in cards_response.json()

    card_product = next(product for product in products if product["product_type"] == "credit_card")
    issue_card_response = client.post(
        f"/api/game/{session_id}/credit-card/{premium_client.id}/issue",
        json={"product_id": card_product["id"], "credit_limit": 12000.0, "used_amount": 1500.0},
    )
    assert issue_card_response.status_code == 200
    assert issue_card_response.json()["credit_limit"] == 12000.0

    cards_response = client.get(f"/api/game/{session_id}/loan-portfolio/cards")
    assert any(card["client_id"] == premium_client.id for card in cards_response.json()["cards"])

    toggle_response = client.post(
        f"/api/game/{session_id}/collection-dept/toggle",
        params={
            "enabled": True,
            "company_name": "RecuperaX",
            "monthly_cost": 8900.0,
            "efficiency": 0.82,
        },
    )
    assert toggle_response.status_code == 200
    assert toggle_response.json()["active"] is True
    assert toggle_response.json()["monthly_cost"] == 8900.0
    assert toggle_response.json()["company_name"] == "RecuperaX"
    assert toggle_response.json()["efficiency"] == 0.82

    status_response = client.get(f"/api/game/{session_id}/collection-dept/status")
    assert status_response.status_code == 200
    assert status_response.json()["company_name"] == "RecuperaX"
    assert status_response.json()["efficiency"] == 0.82

    disable_response = client.post(f"/api/game/{session_id}/collection-dept/toggle", params={"enabled": False})
    assert disable_response.status_code == 200
    assert disable_response.json()["company_name"] is None
    assert disable_response.json()["efficiency"] == 0.5


def test_generic_loan_proposal_rejects_special_credit_products(client, db_session: Session) -> None:
    response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "analyst", "bank_name": "Banco Validacao"},
    )
    assert response.status_code == 200

    session_id = response.json()["session"]["id"]
    mortgage_client = Client(
        game_session_id=session_id,
        name="Cliente Especial",
        income=22_000.0,
        credit_score=840,
        risk_profile="low",
        satisfaction=70,
        demand_type="request_mortgage",
        demand_details={"property_value": 450_000.0, "down_payment": 120_000.0, "term_months": 240},
        status="waiting",
        patience=100,
        session_day=1,
        session_period="morning",
    )
    db_session.add(mortgage_client)
    db_session.commit()
    db_session.refresh(mortgage_client)

    products = client.get(f"/api/game/{session_id}/products").json()["products"]
    mortgage_product = next(product for product in products if product["product_type"] == "mortgage")

    proposal_response = client.post(
        f"/api/game/{session_id}/loan-proposal/{mortgage_client.id}",
        params={"product_id": mortgage_product["id"]},
    )
    assert proposal_response.status_code == 400
    assert "generic loan proposal flow" in proposal_response.json()["detail"]


def test_credit_defense_supports_special_credit_requests(client, db_session: Session) -> None:
    response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "manager", "bank_name": "Banco Defesa"},
    )
    assert response.status_code == 200

    session_id = response.json()["session"]["id"]
    mortgage_client = Client(
        game_session_id=session_id,
        name="Cliente Defesa Imovel",
        income=9_500.0,
        credit_score=560,
        risk_profile="medium",
        satisfaction=62,
        demand_type="request_mortgage",
        demand_details={"property_value": 380_000.0, "down_payment": 50_000.0, "term_months": 300},
        status="waiting",
        patience=90,
        session_day=1,
        session_period="morning",
    )
    working_capital_client = Client(
        game_session_id=session_id,
        name="Cliente Defesa Giro",
        income=18_000.0,
        credit_score=540,
        risk_profile="high",
        satisfaction=58,
        demand_type="request_working_capital",
        demand_details={"amount": 120_000.0, "term_months": 18},
        status="waiting",
        patience=90,
        session_day=1,
        session_period="morning",
    )
    db_session.add_all([mortgage_client, working_capital_client])
    db_session.commit()
    db_session.refresh(mortgage_client)
    db_session.refresh(working_capital_client)

    mortgage_defense = client.post(f"/api/game/{session_id}/client/{mortgage_client.id}/credit-defense")
    assert mortgage_defense.status_code == 200
    assert mortgage_defense.json()["approved"] is True
    assert mortgage_defense.json()["defense_type"] == "mortgage"
    assert mortgage_defense.json()["product_type"] == "mortgage"

    working_capital_defense = client.post(f"/api/game/{session_id}/client/{working_capital_client.id}/credit-defense")
    assert working_capital_defense.status_code == 200
    assert working_capital_defense.json()["approved"] is True
    assert working_capital_defense.json()["defense_type"] == "working_capital"
    assert working_capital_defense.json()["product_type"] == "working_capital"


def test_serve_client_applies_mortgage_defense_override(client, db_session: Session) -> None:
    response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "manager", "bank_name": "Banco Override"},
    )
    assert response.status_code == 200

    session_id = response.json()["session"]["id"]
    mortgage_client = Client(
        game_session_id=session_id,
        name="Cliente Override Imovel",
        income=9_000.0,
        credit_score=520,
        risk_profile="high",
        satisfaction=55,
        demand_type="request_mortgage",
        demand_details={"property_value": 1_000_000.0, "down_payment": 100_000.0, "term_months": 240},
        status="waiting",
        patience=90,
        session_day=1,
        session_period="morning",
    )
    db_session.add(mortgage_client)
    db_session.commit()
    db_session.refresh(mortgage_client)

    products = client.get(f"/api/game/{session_id}/products").json()["products"]
    mortgage_product = next(product for product in products if product["product_type"] == "mortgage")

    serve_response = client.post(
        f"/api/game/{session_id}/serve/{mortgage_client.id}",
        json={
            "type": "approve_mortgage",
            "product_id": mortgage_product["id"],
            "property_value": 1_000_000.0,
            "down_payment": 100_000.0,
            "term_months": 180,
            "rate": 1.4,
            "defense_override": True,
        },
    )
    assert serve_response.status_code == 200
    assert serve_response.json()["success"] is True
    assert serve_response.json()["loan_id"] is not None

    db_session.refresh(mortgage_client)
    service_result = (mortgage_client.demand_details or {}).get("service_result", {})
    assert service_result.get("defense_override") is True


def test_mortgage_approve_endpoint_applies_same_capital_delta_as_service_flow(client, db_session: Session) -> None:
    response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "manager", "bank_name": "Banco Hipoteca API"},
    )
    assert response.status_code == 200

    session_id = response.json()["session"]["id"]
    mortgage_client = Client(
        game_session_id=session_id,
        name="Cliente Endpoint Imovel",
        income=21_000.0,
        credit_score=840,
        risk_profile="low",
        satisfaction=70,
        demand_type="request_mortgage",
        demand_details={"property_value": 450_000.0, "down_payment": 120_000.0, "term_months": 240},
        status="waiting",
        patience=90,
        session_day=1,
        session_period="morning",
    )
    db_session.add(mortgage_client)
    db_session.commit()
    db_session.refresh(mortgage_client)

    products = client.get(f"/api/game/{session_id}/products").json()["products"]
    mortgage_product = next(product for product in products if product["product_type"] == "mortgage")
    initial_capital = client.get(f"/api/game/{session_id}/bank").json()["capital"]

    approve_response = client.post(
        f"/api/game/{session_id}/mortgage/approve",
        json={
            "client_id": mortgage_client.id,
            "product_id": mortgage_product["id"],
            "property_value": 450_000.0,
            "down_payment": 120_000.0,
            "rate": 12.0,
            "term_months": 240,
            "amortization_type": "SAC",
        },
    )
    assert approve_response.status_code == 200

    final_capital = client.get(f"/api/game/{session_id}/bank").json()["capital"]
    financed_amount = 330_000.0
    expected_capital = round(initial_capital - financed_amount + 2_500.0 + mortgage_product["commission"], 2)
    assert final_capital == expected_capital


def test_working_capital_approve_endpoint_adds_opening_fee_and_commission_to_capital(client, db_session: Session) -> None:
    response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "manager", "bank_name": "Banco Giro API"},
    )
    assert response.status_code == 200

    session_id = response.json()["session"]["id"]
    working_capital_client = Client(
        game_session_id=session_id,
        name="Cliente Endpoint Giro",
        person_type="pj",
        income=30_000.0,
        monthly_revenue=30_000.0,
        credit_score=820,
        risk_profile="low",
        satisfaction=72,
        demand_type="request_working_capital",
        demand_details={"amount": 80_000.0, "term_months": 12},
        status="waiting",
        patience=90,
        session_day=1,
        session_period="morning",
    )
    db_session.add(working_capital_client)
    db_session.commit()
    db_session.refresh(working_capital_client)

    products = client.get(f"/api/game/{session_id}/products").json()["products"]
    working_capital_product = next(product for product in products if product["product_type"] == "working_capital")
    initial_capital = client.get(f"/api/game/{session_id}/bank").json()["capital"]

    approve_response = client.post(
        f"/api/game/{session_id}/working-capital/approve",
        json={
            "client_id": working_capital_client.id,
            "product_id": working_capital_product["id"],
            "amount": 80_000.0,
            "term_months": 12,
        },
    )
    assert approve_response.status_code == 200

    final_capital = client.get(f"/api/game/{session_id}/bank").json()["capital"]
    opening_fee = 1_600.0
    expected_capital = round(initial_capital - 80_000.0 + opening_fee + working_capital_product["commission"], 2)
    assert final_capital == expected_capital


def test_loan_endpoints_reject_non_loan_products(client, db_session: Session) -> None:
    response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "analyst", "bank_name": "Banco Produto"},
    )
    assert response.status_code == 200

    session_id = response.json()["session"]["id"]
    borrower = Client(
        game_session_id=session_id,
        name="Cliente Produto",
        income=14_000.0,
        credit_score=820,
        risk_profile="low",
        satisfaction=70,
        demand_type="loan_request",
        demand_details={"amount": 18_000.0, "term_months": 24},
        status="waiting",
        patience=90,
        session_day=1,
        session_period="morning",
    )
    db_session.add(borrower)
    db_session.commit()
    db_session.refresh(borrower)

    products = client.get(f"/api/game/{session_id}/products").json()["products"]
    checking_product = next(product for product in products if product["product_type"] == "checking_account")

    evaluate_response = client.post(
        f"/api/game/{session_id}/loan/evaluate",
        json={"client_id": borrower.id, "product_id": checking_product["id"], "amount": 18_000.0, "term": 24},
    )
    assert evaluate_response.status_code == 404
    assert evaluate_response.json()["detail"] == "Product is not a loan product"

    approve_response = client.post(
        f"/api/game/{session_id}/loan/approve",
        json={"client_id": borrower.id, "product_id": checking_product["id"], "amount": 18_000.0, "term": 24},
    )
    assert approve_response.status_code == 404
    assert approve_response.json()["detail"] == "Product is not a loan product"


def test_transactions_endpoint_persists_and_lists_entries(client) -> None:
    session_response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "teller", "bank_name": "Banco Ledger"},
    )
    assert session_response.status_code == 200
    session_id = session_response.json()["session"]["id"]

    create_response = client.post(
        f"/api/game/{session_id}/transactions",
        json={
            "type": "revenue",
            "category": "abertura_conta",
            "description": "Conta corrente",
            "amount": 25.0,
            "day": 1,
            "period": "morning",
        },
    )
    assert create_response.status_code == 201
    created = create_response.json()
    assert created["type"] == "revenue"
    assert created["amount"] == 25.0
    assert created["id"] > 0

    list_response = client.get(f"/api/game/{session_id}/transactions")
    assert list_response.status_code == 200
    payload = list_response.json()
    assert len(payload["transactions"]) == 1
    assert payload["transactions"][0]["description"] == "Conta corrente"


def test_transactions_endpoint_blocks_unauthorized_session_access(client) -> None:
    register_response = client.post(
        "/api/auth/register",
        json={"email": "txowner@test.com", "username": "txowner", "password": "secret123"},
    )
    token = register_response.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    owned_session_response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "manager", "bank_name": "Banco Privado"},
        headers=headers,
    )
    assert owned_session_response.status_code == 200
    owned_session_id = owned_session_response.json()["session"]["id"]

    unauth_list_response = client.get(f"/api/game/{owned_session_id}/transactions")
    assert unauth_list_response.status_code == 403
