from __future__ import annotations

from sqlalchemy.orm import Session

from app.engine.basel import calculate_basel_index, calculate_risk_weighted_assets
from app.models.bank import Agency, Bank
from app.models.client import Client
from app.models.game import GameSession
from app.models.interbank import InterbankLoan
from app.models.loan import Collateral, CreditCardAccount, Loan, Product


def _create_bank_context(db_session: Session) -> dict[str, object]:
    bank = Bank(name="Banco Basel", capital=100_000.0)
    db_session.add(bank)
    db_session.flush()

    session = GameSession(bank_id=bank.id, mode="sandbox", player_role="manager")
    agency = Agency(bank_id=bank.id, name="Matriz", location="Sao Paulo")
    db_session.add_all([session, agency])
    db_session.flush()

    products = {
        "personal": Product(
            bank_id=bank.id,
            name="Credito PF",
            product_type="personal_loan",
            interest_rate=20.0,
            commission=0.0,
            min_credit_score=0,
            min_income=0.0,
        ),
        "working_capital": Product(
            bank_id=bank.id,
            name="Capital de Giro",
            product_type="working_capital",
            interest_rate=24.0,
            commission=0.0,
            min_credit_score=0,
            min_income=0.0,
        ),
        "mortgage": Product(
            bank_id=bank.id,
            name="Hipoteca",
            product_type="mortgage",
            interest_rate=12.0,
            commission=0.0,
            min_credit_score=0,
            min_income=0.0,
        ),
        "credit_card": Product(
            bank_id=bank.id,
            name="Cartao",
            product_type="credit_card",
            interest_rate=12.0,
            commission=0.0,
            min_credit_score=0,
            min_income=0.0,
        ),
    }
    db_session.add_all(products.values())
    db_session.flush()

    client_pf = Client(
        game_session_id=session.id,
        bank_id=bank.id,
        is_bank_client=True,
        name="Cliente PF",
        income=5_000.0,
        credit_score=720,
        risk_profile="medium",
        demand_type="deposit",
    )
    client_pj = Client(
        game_session_id=session.id,
        bank_id=bank.id,
        is_bank_client=True,
        name="Cliente PJ",
        person_type="pj",
        income=20_000.0,
        monthly_revenue=120_000.0,
        credit_score=680,
        risk_profile="medium",
        demand_type="deposit",
    )
    db_session.add_all([client_pf, client_pj])
    db_session.flush()

    return {
        "bank": bank,
        "session": session,
        "agency": agency,
        "products": products,
        "client_pf": client_pf,
        "client_pj": client_pj,
    }


def test_calculate_rwa_with_multiple_asset_types(db_session: Session) -> None:
    ctx = _create_bank_context(db_session)
    agency = ctx["agency"]
    products = ctx["products"]
    client_pf = ctx["client_pf"]
    client_pj = ctx["client_pj"]

    personal_loan = Loan(
        client_id=client_pf.id,
        product_id=products["personal"].id,
        agency_id=agency.id,
        amount=100_000.0,
        interest_rate=20.0,
        term_months=24,
        monthly_payment=5_000.0,
        remaining_balance=100_000.0,
        status="active",
    )
    working_capital = Loan(
        client_id=client_pj.id,
        product_id=products["working_capital"].id,
        agency_id=agency.id,
        amount=100_000.0,
        interest_rate=24.0,
        term_months=24,
        monthly_payment=5_500.0,
        remaining_balance=100_000.0,
        status="active",
    )
    mortgage = Loan(
        client_id=client_pf.id,
        product_id=products["mortgage"].id,
        agency_id=agency.id,
        amount=100_000.0,
        interest_rate=12.0,
        term_months=120,
        monthly_payment=1_400.0,
        remaining_balance=100_000.0,
        status="active",
    )
    db_session.add_all([personal_loan, working_capital, mortgage])
    db_session.flush()

    db_session.add(
        Collateral(
            bank_id=ctx["bank"].id,
            loan_id=working_capital.id,
            type="property",
            description="Galpao",
            appraised_value=150_000.0,
            ltv_ratio=0.66,
        )
    )
    db_session.add(
        CreditCardAccount(
            client_id=client_pf.id,
            product_id=products["credit_card"].id,
            agency_id=agency.id,
            credit_limit=30_000.0,
            used_amount=20_000.0,
            bill_due_day=10,
            status="active",
        )
    )
    db_session.add(
        InterbankLoan(
            bank_id=ctx["bank"].id,
            loan_type="manual",
            original_amount=50_000.0,
            remaining_amount=50_000.0,
            interest_rate=12.0,
            daily_payment=0.0,
            term_days=30,
            days_remaining=30,
            created_at_day=1,
            created_at_week=1,
            status="active",
        )
    )
    db_session.commit()

    rwa = calculate_risk_weighted_assets(db_session, ctx["bank"].id)

    assert rwa == 235_000.0


def test_basel_status_by_ratio_range(db_session: Session) -> None:
    ctx = _create_bank_context(db_session)
    agency = ctx["agency"]
    product = ctx["products"]["personal"]
    client = ctx["client_pf"]
    bank = ctx["bank"]

    db_session.add(
        Loan(
            client_id=client.id,
            product_id=product.id,
            agency_id=agency.id,
            amount=100_000.0,
            interest_rate=20.0,
            term_months=24,
            monthly_payment=5_000.0,
            remaining_balance=100_000.0,
            status="active",
        )
    )
    db_session.commit()

    bank.capital = 8_000.0
    adequate = calculate_basel_index(db_session, bank, 1)
    bank.capital = 7_000.0
    warning = calculate_basel_index(db_session, bank, 2)
    bank.capital = 5_000.0
    critical = calculate_basel_index(db_session, bank, 3)
    bank.capital = 3_000.0
    intervention = calculate_basel_index(db_session, bank, 4)

    assert adequate.status == "adequate"
    assert warning.status == "warning"
    assert critical.status == "critical"
    assert intervention.status == "intervention"
    assert adequate.basel_ratio == 10.67
    assert warning.basel_ratio == 9.33
    assert critical.basel_ratio == 6.67
    assert intervention.basel_ratio == 4.0


def test_compliance_endpoints_return_snapshots(client) -> None:
    response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "manager", "bank_name": "Banco Compliance API"},
    )
    assert response.status_code == 200
    session_id = response.json()["session"]["id"]

    basel_response = client.get(f"/api/game/{session_id}/compliance/basel")
    balance_response = client.get(f"/api/game/{session_id}/compliance/balance-sheet")
    regulatory_response = client.get(f"/api/game/{session_id}/compliance/regulatory")
    audits_response = client.get(f"/api/game/{session_id}/compliance/audits")
    pld_response = client.get(f"/api/game/{session_id}/compliance/pld")

    assert basel_response.status_code == 200
    assert balance_response.status_code == 200
    assert regulatory_response.status_code == 200
    assert audits_response.status_code == 200
    assert pld_response.status_code == 200
    assert "basel_ratio" in basel_response.json()
    assert "total_assets" in balance_response.json()
    assert "pending_pld_alerts" in regulatory_response.json()
    assert audits_response.json() == {"audits": []}
    assert pld_response.json() == {"alerts": []}
