from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.simulation_state import start_new_session
from app.engine.treasury import build_compulsory_snapshot, process_compulsory_reserve
from app.models.bank import Agency, Bank
from app.models.client import Account
from app.models.game import GameSession


def _seeded_bank_context(db_session: Session) -> tuple[GameSession, Bank, Account]:
    session = start_new_session(db_session, "career", "manager", "Banco Tesouraria")
    persisted_session = db_session.get(GameSession, session.id)
    assert persisted_session is not None
    bank = db_session.get(Bank, persisted_session.bank_id)
    assert bank is not None
    account = db_session.scalar(
        select(Account)
        .join(Agency, Agency.id == Account.agency_id)
        .where(Agency.bank_id == bank.id)
        .order_by(Account.id.asc())
    )
    assert account is not None
    return persisted_session, bank, account


def test_compulsory_reserve_calculation(db_session: Session) -> None:
    _, bank, account = _seeded_bank_context(db_session)
    bank.capital = 500_000.0
    account.balance = 1_000_000.0
    db_session.commit()

    position = process_compulsory_reserve(db_session, bank, 1)

    assert position.demand_deposits == 1_000_000.0
    assert position.compulsory_reserve_amount == 210_000.0
    assert position.available_cash == 290_000.0
    assert position.reserve_deficit == 0.0
    assert position.penalty_amount == 0.0


def test_compulsory_deficit_penalty(db_session: Session) -> None:
    _, bank, account = _seeded_bank_context(db_session)
    bank.capital = 100_000.0
    account.balance = 1_000_000.0
    db_session.commit()

    position = process_compulsory_reserve(db_session, bank, 1)

    assert position.compulsory_reserve_amount == 210_000.0
    assert position.reserve_deficit == 110_000.0
    assert position.penalty_amount == 110.0
    assert bank.capital == 99_890.0


def test_treasury_endpoints_return_summary(client, db_session: Session) -> None:
    response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "manager", "bank_name": "Banco API Tesouraria"},
    )
    assert response.status_code == 200
    session_id = response.json()["session"]["id"]

    summary_response = client.get(f"/api/game/{session_id}/treasury")
    compulsory_response = client.get(f"/api/game/{session_id}/treasury/compulsory")
    cashflow_response = client.get(f"/api/game/{session_id}/treasury/cashflow")

    assert summary_response.status_code == 200
    assert compulsory_response.status_code == 200
    assert cashflow_response.status_code == 200
    assert "position" in summary_response.json()
    assert "cashflow" in summary_response.json()

    session = db_session.get(GameSession, session_id)
    assert session is not None
    snapshot = build_compulsory_snapshot(db_session, session.bank, 1)
    assert compulsory_response.json()["compulsory_reserve_amount"] == snapshot["compulsory_reserve_amount"]
