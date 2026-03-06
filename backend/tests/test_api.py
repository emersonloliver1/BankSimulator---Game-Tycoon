from __future__ import annotations

from sqlalchemy.orm import Session

from app.models.client import Client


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
