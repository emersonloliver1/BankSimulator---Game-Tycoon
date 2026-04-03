from __future__ import annotations

from app.engine.npc_autonomy import (
    calculate_capacity,
    process_analyst_actions,
    process_director_actions,
    process_manager_actions,
    process_teller_actions,
)
from app.models.bank import Agency, Bank
from app.models.client import Client
from app.models.compliance import SuspiciousActivity
from app.models.employee import Employee
from app.models.game import GameSession


def _build_branch(db_session):
    bank = Bank(name="Banco NPC", capital=500_000.0)
    db_session.add(bank)
    db_session.flush()

    agency = Agency(bank_id=bank.id, name="Matriz", location="Centro")
    session = GameSession(bank_id=bank.id, mode="career", player_role="manager")
    db_session.add_all([agency, session])
    db_session.flush()
    return bank, agency, session


def test_calculate_capacity_scales_with_skill(db_session) -> None:
    low_skill = Employee(agency_id=1, name="Junior", role="teller", salary=3200.0, skill=40, motivation=60)
    high_skill = Employee(agency_id=1, name="Senior", role="teller", salary=3200.0, skill=80, motivation=60)

    assert calculate_capacity(high_skill) > calculate_capacity(low_skill)


def test_teller_does_not_process_complex_demands(db_session) -> None:
    _, agency, session = _build_branch(db_session)
    teller = Employee(agency_id=agency.id, name="Caixa", role="teller", salary=3200.0, skill=75, motivation=70)
    complex_client = Client(
        game_session_id=session.id,
        name="Cliente Complexo",
        income=8000.0,
        credit_score=720,
        risk_profile="medium",
        demand_type="loan_request",
        status="waiting",
    )
    db_session.add_all([teller, complex_client])
    db_session.flush()

    result = process_teller_actions(db_session, teller, session.id, [complex_client], [])

    assert result["served"] == 0
    assert result["escalated"] == 1
    assert complex_client.status == "waiting"


def test_analyst_prepares_parecer_but_escalates_decision(db_session) -> None:
    _, agency, session = _build_branch(db_session)
    analyst = Employee(agency_id=agency.id, name="Analista", role="analyst", salary=5200.0, skill=82, motivation=75)
    client = Client(
        game_session_id=session.id,
        name="Cliente Credito",
        income=12000.0,
        credit_score=760,
        risk_profile="low",
        demand_type="loan_request",
        status="waiting",
    )
    db_session.add_all([analyst, client])
    db_session.flush()

    result = process_analyst_actions(db_session, analyst, session.id, [client], ["credito"])

    assert result["pareceres_prepared"] >= 1
    assert result["escalated"] == 1
    assert client.status == "waiting"


def test_manager_resolves_complaints_and_boosts_motivation(db_session) -> None:
    bank, agency, session = _build_branch(db_session)
    manager = Employee(agency_id=agency.id, name="Gerente", role="manager", salary=7800.0, skill=80, motivation=70)
    teller = Employee(agency_id=agency.id, name="Caixa", role="teller", salary=3200.0, skill=60, motivation=50)
    complaint = Client(
        game_session_id=session.id,
        bank_id=bank.id,
        is_bank_client=True,
        name="Cliente Insatisfeito",
        income=5000.0,
        credit_score=650,
        risk_profile="medium",
        demand_type="complaint",
        status="waiting",
        satisfaction=40,
    )
    db_session.add_all([manager, teller, complaint])
    db_session.flush()

    result = process_manager_actions(db_session, manager, bank, [])

    assert result["complaints_resolved"] == 1
    assert complaint.status == "served"
    assert teller.motivation == 51


def test_director_reviews_pld_alerts(db_session) -> None:
    bank, agency, session = _build_branch(db_session)
    director = Employee(agency_id=agency.id, name="Diretor", role="director", salary=12000.0, skill=85, motivation=80)
    client = Client(
        game_session_id=session.id,
        bank_id=bank.id,
        is_bank_client=True,
        name="Cliente PLD",
        income=9000.0,
        credit_score=680,
        risk_profile="medium",
        demand_type="deposit",
        status="waiting",
    )
    db_session.add_all([director, client])
    db_session.flush()

    alert = SuspiciousActivity(
        bank_id=bank.id,
        client_id=client.id,
        type="cash",
        description="Movimentacao fora do perfil",
        amount=25000.0,
        day=1,
        status="pending",
        is_real=1,
        deadline_day=2,
    )
    db_session.add(alert)
    db_session.flush()

    result = process_director_actions(db_session, director, bank, ["compliance"])

    assert result["pld_reviewed"] == 1
    assert alert.status == "reported"
