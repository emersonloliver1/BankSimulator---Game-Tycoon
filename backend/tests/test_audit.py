from __future__ import annotations

import json
from unittest.mock import patch

from sqlalchemy.orm import Session

from app.engine.audit import run_audit, should_trigger_audit
from app.engine.provisioning import create_risk_classification
from app.models.bank import Agency, Bank
from app.models.client import Client
from app.models.compliance import BaselIndicator, SuspiciousActivity
from app.models.game import GameSession
from app.models.loan import Loan, Product


def _create_audit_context(db_session: Session) -> dict[str, object]:
    bank = Bank(name="Banco Auditoria", capital=500_000.0, reputation=50)
    db_session.add(bank)
    db_session.flush()

    session = GameSession(bank_id=bank.id, mode="sandbox", player_role="manager")
    agency = Agency(bank_id=bank.id, name="Matriz", location="Sao Paulo")
    product = Product(
        bank_id=bank.id,
        name="Credito PF",
        product_type="personal_loan",
        interest_rate=20.0,
        commission=0.0,
        min_credit_score=0,
        min_income=0.0,
    )
    db_session.add_all([session, agency, product])
    db_session.flush()

    client = Client(
        game_session_id=session.id,
        bank_id=bank.id,
        is_bank_client=True,
        name="Cliente Auditoria",
        income=8_000.0,
        credit_score=700,
        risk_profile="medium",
        demand_type="deposit",
    )
    db_session.add(client)
    db_session.flush()

    return {
        "bank": bank,
        "session": session,
        "agency": agency,
        "product": product,
        "client": client,
    }


def _create_classified_loan(db_session: Session, ctx: dict[str, object]) -> Loan:
    loan = Loan(
        client_id=ctx["client"].id,
        product_id=ctx["product"].id,
        agency_id=ctx["agency"].id,
        amount=100_000.0,
        interest_rate=20.0,
        term_months=24,
        monthly_payment=5_000.0,
        remaining_balance=100_000.0,
        status="active",
    )
    db_session.add(loan)
    db_session.flush()
    create_risk_classification(db_session, ctx["bank"].id, loan_id=loan.id, credit_score=850, has_collateral=False)
    db_session.flush()
    return loan


def test_should_trigger_audit_by_frequency_and_low_basel(db_session: Session) -> None:
    ctx = _create_audit_context(db_session)
    bank = ctx["bank"]

    assert should_trigger_audit(4, bank.id, db_session) == "internal"
    assert should_trigger_audit(12, bank.id, db_session) == "external"

    db_session.add(BaselIndicator(bank_id=bank.id, day=20, basel_ratio=9.0, status="warning"))
    db_session.commit()

    assert should_trigger_audit(9, bank.id, db_session) == "bacen"

    db_session.query(BaselIndicator).delete()
    db_session.commit()
    with patch("app.engine.audit.random.random", return_value=0.05):
        assert should_trigger_audit(9, bank.id, db_session) == "bacen"


def test_run_audit_returns_approved_without_findings(db_session: Session) -> None:
    ctx = _create_audit_context(db_session)
    bank = ctx["bank"]

    audit = run_audit(db_session, bank, "internal", 4, 5)

    assert audit.result == "approved"
    assert json.loads(audit.findings) == []
    assert json.loads(audit.penalties) == []
    assert bank.reputation == 55


def test_run_audit_returns_qualified_for_high_findings(db_session: Session) -> None:
    ctx = _create_audit_context(db_session)
    bank = ctx["bank"]
    _create_classified_loan(db_session, ctx)
    db_session.add(BaselIndicator(bank_id=bank.id, day=5, basel_ratio=9.0, status="warning"))
    db_session.commit()

    audit = run_audit(db_session, bank, "external", 12, 5)
    findings = json.loads(audit.findings)

    assert audit.result == "qualified"
    assert {finding["area"] for finding in findings} == {"provisao", "basileia"}
    assert audit.response_deadline == 25
    assert bank.reputation == 47


def test_run_audit_failed_applies_penalties_and_pld_findings(db_session: Session) -> None:
    ctx = _create_audit_context(db_session)
    bank = ctx["bank"]
    client = ctx["client"]
    _create_classified_loan(db_session, ctx)
    bank.capital = 600_000.0
    db_session.add(BaselIndicator(bank_id=bank.id, day=10, basel_ratio=7.0, status="critical"))
    db_session.add_all(
        [
            SuspiciousActivity(
                bank_id=bank.id,
                client_id=client.id,
                type="large_cash",
                description="Missed 1",
                amount=100_000.0,
                day=5,
                status="missed",
                is_real=1,
                deadline_day=10,
            ),
            SuspiciousActivity(
                bank_id=bank.id,
                client_id=client.id,
                type="large_cash",
                description="Missed 2",
                amount=120_000.0,
                day=5,
                status="missed",
                is_real=1,
                deadline_day=10,
            ),
            SuspiciousActivity(
                bank_id=bank.id,
                client_id=client.id,
                type="large_cash",
                description="Missed 3",
                amount=140_000.0,
                day=5,
                status="missed",
                is_real=1,
                deadline_day=10,
            ),
            SuspiciousActivity(
                bank_id=bank.id,
                client_id=client.id,
                type="structured_deposits",
                description="Arquivado real",
                amount=80_000.0,
                day=5,
                status="archived",
                is_real=1,
                deadline_day=10,
            ),
        ]
    )
    db_session.commit()

    audit = run_audit(db_session, bank, "bacen", 9, 10)
    findings = json.loads(audit.findings)
    penalties = json.loads(audit.penalties)

    assert audit.result == "failed"
    assert {finding["area"] for finding in findings} == {"provisao", "basileia", "pld"}
    assert penalties[0] == {"type": "fine", "amount": 100000.0}
    assert bank.capital == 500_000.0
    assert bank.reputation == 40
