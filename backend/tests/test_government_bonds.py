from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.government_bonds import (
    buy_bond,
    calculate_lft_price,
    calculate_ltn_price,
    sell_bond,
)
from app.engine.simulation_state import start_new_session
from app.models.bank import Agency, Bank
from app.models.client import Account
from app.models.game import GameSession
from app.models.treasury import GovernmentBond


def _seeded_bank_context(db_session: Session) -> tuple[GameSession, Bank, Account]:
    session = start_new_session(db_session, "career", "manager", "Banco Titulos")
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


def test_lft_price_increases_with_selic() -> None:
    price = calculate_lft_price(1000, 0.0004, 252)
    assert price > 1000


def test_ltn_price_at_maturity() -> None:
    price = calculate_ltn_price(1000, 0.10, 0)
    assert price == 1000


def test_bond_buy_reduces_capital(db_session: Session) -> None:
    _, bank, account = _seeded_bank_context(db_session)
    bank.capital = 400_000.0
    account.balance = 100_000.0
    db_session.commit()

    bond = buy_bond(
        db=db_session,
        bank=bank,
        bond_type="LFT",
        face_value=50_000.0,
        current_day=1,
        maturity_day=30,
        selic=13.75,
    )

    assert bond.purchase_price == 50_000.0
    assert bank.capital == 350_000.0


def test_bond_sell_adds_capital(db_session: Session) -> None:
    _, bank, account = _seeded_bank_context(db_session)
    bank.capital = 400_000.0
    account.balance = 100_000.0
    db_session.commit()

    bond = buy_bond(
        db=db_session,
        bank=bank,
        bond_type="LFT",
        face_value=30_000.0,
        current_day=1,
        maturity_day=30,
        selic=13.75,
    )
    bond.current_price = 31_200.0
    db_session.flush()

    profit = sell_bond(db_session, bank, bond.id, 2)

    assert profit == 1_200.0
    assert bank.capital == 401_200.0
    assert bond.status == "sold"


def test_treasury_bond_endpoints_buy_and_sell(client, db_session: Session) -> None:
    response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "manager", "bank_name": "Banco API Titulos"},
    )
    assert response.status_code == 200
    session_id = response.json()["session"]["id"]

    session = db_session.get(GameSession, session_id)
    assert session is not None
    bank = db_session.get(Bank, session.bank_id)
    assert bank is not None
    account = db_session.scalar(
        select(Account)
        .join(Agency, Agency.id == Account.agency_id)
        .where(Agency.bank_id == bank.id)
        .order_by(Account.id.asc())
    )
    assert account is not None

    bank.capital = 500_000.0
    account.balance = 120_000.0
    db_session.commit()

    buy_response = client.post(
        f"/api/game/{session_id}/treasury/bonds/buy",
        json={"type": "LFT", "face_value": 40_000.0, "maturity_day": 20},
    )
    assert buy_response.status_code == 200
    bond_id = buy_response.json()["id"]

    bond = db_session.get(GovernmentBond, bond_id)
    assert bond is not None
    bond.current_price = 40_500.0
    db_session.commit()

    sell_response = client.post(f"/api/game/{session_id}/treasury/bonds/{bond_id}/sell")
    portfolio_response = client.get(f"/api/game/{session_id}/treasury/bonds")

    assert sell_response.status_code == 200
    assert sell_response.json()["profit"] == 500.0
    assert portfolio_response.status_code == 200
    assert portfolio_response.json()["count"] == 0
