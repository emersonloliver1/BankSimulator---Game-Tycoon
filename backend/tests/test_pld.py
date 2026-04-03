from __future__ import annotations

import random
from unittest.mock import patch

from sqlalchemy.orm import Session

from app.engine.pld import generate_suspicious_activity, get_bank_clients, process_expired_alerts, archive_activity, report_activity
from app.engine.simulation_state import start_new_session
from app.models.bank import Bank
from app.models.client import Client
from app.models.compliance import SuspiciousActivity
from app.models.game import GameSession


def _seed_pld_session(db_session: Session) -> tuple[GameSession, Bank]:
    session = start_new_session(db_session, "sandbox", "manager", "Banco PLD")
    persisted_session = db_session.get(GameSession, session.id)
    assert persisted_session is not None
    bank = db_session.get(Bank, persisted_session.bank_id)
    assert bank is not None
    return persisted_session, bank


def test_generate_pld_alerts_follow_real_false_positive_ratio(db_session: Session) -> None:
    session, bank = _seed_pld_session(db_session)
    extra_clients = [
        Client(
            game_session_id=session.id,
            bank_id=bank.id,
            is_bank_client=True,
            name=f"Cliente {index}",
            income=4_000.0 + index * 100,
            credit_score=650,
            risk_profile="medium",
            demand_type="deposit",
        )
        for index in range(1, 11)
    ]
    db_session.add_all(extra_clients)
    db_session.commit()

    clients = get_bank_clients(db_session, bank.id)
    random.seed(12345)
    alerts = [generate_suspicious_activity(db_session, bank.id, 10, clients) for _ in range(400)]
    db_session.flush()

    real_ratio = sum(int(alert.is_real) for alert in alerts if alert is not None) / len(alerts)

    assert 0.62 <= real_ratio <= 0.78


def test_expired_pld_alerts_apply_penalties(db_session: Session) -> None:
    session, bank = _seed_pld_session(db_session)
    client = get_bank_clients(db_session, bank.id)[0]
    bank.capital = 1_000_000.0

    real_alert = SuspiciousActivity(
        bank_id=bank.id,
        client_id=client.id,
        type="large_cash",
        description="Real",
        amount=120_000.0,
        day=1,
        status="pending",
        is_real=1,
        deadline_day=5,
    )
    false_positive = SuspiciousActivity(
        bank_id=bank.id,
        client_id=client.id,
        type="income_mismatch",
        description="Falso positivo",
        amount=80_000.0,
        day=1,
        status="pending",
        is_real=0,
        deadline_day=5,
    )
    db_session.add_all([real_alert, false_positive])
    db_session.commit()

    with patch("app.engine.pld.random.randint", return_value=100):
        result = process_expired_alerts(db_session, bank.id, 6)

    assert result == {"expired_count": 2, "total_penalties": 100_000.0}
    assert real_alert.status == "missed"
    assert false_positive.status == "missed"
    assert real_alert.penalty_amount == 100_000.0
    assert false_positive.penalty_amount is None
    assert bank.capital == 900_000.0


def test_report_and_archive_pld_alerts(db_session: Session) -> None:
    session, bank = _seed_pld_session(db_session)
    client = get_bank_clients(db_session, bank.id)[0]

    report_alert = SuspiciousActivity(
        bank_id=bank.id,
        client_id=client.id,
        type="rapid_movement",
        description="Reportar",
        amount=50_000.0,
        day=2,
        status="pending",
        is_real=1,
        deadline_day=7,
    )
    archive_alert = SuspiciousActivity(
        bank_id=bank.id,
        client_id=client.id,
        type="structured_deposits",
        description="Arquivar",
        amount=40_000.0,
        day=2,
        status="pending",
        is_real=1,
        deadline_day=7,
    )
    db_session.add_all([report_alert, archive_alert])
    db_session.commit()

    report_result = report_activity(db_session, report_alert.id)
    archive_result = archive_activity(db_session, archive_alert.id)

    assert report_result == {"success": True, "was_real": True}
    assert archive_result == {"success": True, "risk": True}
    assert report_alert.status == "reported"
    assert report_alert.reported_at is not None
    assert archive_alert.status == "archived"


def test_pld_endpoints_report_and_archive(client, db_session: Session) -> None:
    session, bank = _seed_pld_session(db_session)
    client_record = get_bank_clients(db_session, bank.id)[0]
    alert = SuspiciousActivity(
        bank_id=bank.id,
        client_id=client_record.id,
        type="large_cash",
        description="API",
        amount=90_000.0,
        day=3,
        status="pending",
        is_real=0,
        deadline_day=8,
    )
    db_session.add(alert)
    db_session.commit()

    list_response = client.get(f"/api/game/{session.id}/compliance/pld")
    report_response = client.post(f"/api/game/{session.id}/compliance/pld/{alert.id}/report")

    assert list_response.status_code == 200
    assert list_response.json()["alerts"][0]["id"] == alert.id
    assert report_response.status_code == 200
    assert report_response.json()["success"] is True
