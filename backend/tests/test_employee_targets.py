from __future__ import annotations

from app.engine.employee_targets import evaluate_weekly_targets, generate_weekly_targets, update_target_progress
from app.engine.simulation_service import train_employee
from app.models.bank import Agency, Bank
from app.models.employee import Employee


def _setup_employees(db_session):
    bank = Bank(name="Banco Metas", capital=200_000.0)
    db_session.add(bank)
    db_session.flush()

    agency = Agency(bank_id=bank.id, name="Matriz", location="Centro")
    db_session.add(agency)
    db_session.flush()

    teller = Employee(agency_id=agency.id, name="Caixa", role="teller", salary=3200.0, skill=60, motivation=70)
    analyst = Employee(agency_id=agency.id, name="Analista", role="analyst", salary=5200.0, skill=75, motivation=70)
    manager = Employee(agency_id=agency.id, name="Gerente", role="manager", salary=7800.0, skill=80, motivation=70)
    director = Employee(agency_id=agency.id, name="Diretor", role="director", salary=12000.0, skill=85, motivation=70)
    db_session.add_all([teller, analyst, manager, director])
    db_session.flush()
    return bank, teller, analyst, manager, director


def test_generate_weekly_targets_by_role(db_session) -> None:
    bank, teller, analyst, manager, director = _setup_employees(db_session)

    targets = generate_weekly_targets(db_session, bank.id, 1)

    teller_targets = {target.target_type for target in targets if target.employee_id == teller.id}
    analyst_targets = {target.target_type for target in targets if target.employee_id == analyst.id}
    manager_targets = {target.target_type for target in targets if target.employee_id == manager.id}
    director_targets = {target.target_type for target in targets if target.employee_id == director.id}

    assert teller_targets == {"accounts_opened", "products_sold"}
    assert analyst_targets == {"accounts_opened", "loans_prepared"}
    assert manager_targets == {"collections", "complaints_resolved"}
    assert director_targets == {"audits_reviewed", "products_sold"}


def test_update_progress_and_evaluate_targets(db_session) -> None:
    bank, teller, analyst, _, _ = _setup_employees(db_session)
    generate_weekly_targets(db_session, bank.id, 1)

    update_target_progress(db_session, teller.id, "accounts_opened", increment=10)
    update_target_progress(db_session, teller.id, "products_sold", increment=10)
    update_target_progress(db_session, analyst.id, "accounts_opened", increment=1)

    result = evaluate_weekly_targets(db_session, bank.id, 1)

    assert result["achieved"] >= 2
    assert result["missed"] >= 1
    assert result["total_bonus"] > 0
    assert teller.motivation == 80
    assert analyst.motivation == 65


def test_specialized_training_updates_specialization(db_session) -> None:
    bank, teller, _, _, _ = _setup_employees(db_session)

    result = train_employee(db_session, teller, "compliance_training", bank)

    assert result["training_type"] == "compliance_training"
    assert teller.specialization == "compliance"
    assert teller.skill == 65
    assert bank.capital == 195_000.0
