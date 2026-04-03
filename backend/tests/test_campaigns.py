from __future__ import annotations

import json

from app.engine.campaigns import create_campaign, get_active_campaign_multiplier, process_daily_campaign
from app.engine.client_generator import generate_client_queue
from app.models.bank import Bank
from app.models.game import GameSession


def test_campaign_charges_daily_cost_and_completes(db_session) -> None:
    bank = Bank(name="Banco Marketing", capital=100_000.0)
    db_session.add(bank)
    db_session.flush()

    create_campaign(
        db=db_session,
        bank=bank,
        name="Cartao Premium",
        product_type="credit_card",
        bonus_description="Anuidade zero",
        marketing_cost=2000.0,
        demand_multiplier=1.8,
        duration_days=2,
    )
    db_session.flush()

    first_day = process_daily_campaign(db_session, bank)
    second_day = process_daily_campaign(db_session, bank)

    assert first_day is not None
    assert first_day["daily_cost"] == 2000.0
    assert second_day is not None
    assert second_day["days_remaining"] == 0
    assert bank.capital == 96_000.0


def test_only_one_active_campaign_is_allowed(db_session) -> None:
    bank = Bank(name="Banco Unico", capital=100_000.0)
    db_session.add(bank)
    db_session.flush()

    create_campaign(
        db=db_session,
        bank=bank,
        name="Seguro",
        product_type="insurance",
        bonus_description="Mes gratis",
        marketing_cost=1500.0,
        demand_multiplier=1.4,
        duration_days=3,
    )

    try:
        create_campaign(
            db=db_session,
            bank=bank,
            name="CDB",
            product_type="cdb",
            bonus_description="Taxa promocional",
            marketing_cost=1800.0,
            demand_multiplier=1.2,
            duration_days=4,
        )
    except ValueError as exc:
        assert "campanha ativa" in str(exc).lower()
    else:
        raise AssertionError("Era esperado bloquear a segunda campanha ativa")


def test_client_generator_uses_active_campaign_multiplier(db_session, monkeypatch) -> None:
    bank = Bank(name="Banco Fila", capital=100_000.0)
    db_session.add(bank)
    db_session.flush()

    campaign = create_campaign(
        db=db_session,
        bank=bank,
        name="Empurrao Cartao",
        product_type="credit_card",
        bonus_description="Limite extra",
        marketing_cost=1000.0,
        demand_multiplier=3.0,
        duration_days=5,
    )
    session = GameSession(id=99, bank_id=bank.id, mode="career", player_role="manager", economic_scenario="stable")

    original_choices = __import__("app.engine.client_generator", fromlist=["random"]).random.choices

    def fake_choices(population, weights=None, k=1):
        if population == ["pf", "pj"]:
            return ["pf"]
        if population == ["receptivo", "cauteloso", "impaciente", "desconfiado", "fiel"]:
            return ["receptivo"]
        if isinstance(population, list) and "buy_card" in population:
            buy_card_weight = weights[population.index("buy_card")]
            loan_request_weight = weights[population.index("loan_request")]
            assert buy_card_weight > loan_request_weight
            return ["buy_card"]
        return original_choices(population, weights=weights, k=k)

    monkeypatch.setattr("app.engine.client_generator.random.choices", fake_choices)

    queue = generate_client_queue(
        session=session,
        day=1,
        period="morning",
        count=1,
        db_session=db_session,
    )
    db_session.refresh(campaign)

    assert queue[0]["demand_type"] == "buy_card"
    assert get_active_campaign_multiplier(db_session, bank.id) == {"product_type": "credit_card", "multiplier": 3.0}
    assert json.loads(campaign.results)["clients_attracted"] == 1
