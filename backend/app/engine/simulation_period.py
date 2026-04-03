from __future__ import annotations

import random

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.config import settings
from app.engine.account_movements import simulate_daily_movements
from app.engine.advanced_products import process_daily_pension
from app.engine.behavioral_scoring import increment_relationship_months, update_all_behavioral_scores
from app.engine.audit import run_audit, should_trigger_audit
from app.engine.basel import apply_basel_consequences, calculate_basel_index, get_latest_basel_indicator
from app.engine.briefing import get_absolute_day
from app.engine.campaigns import process_daily_campaign
from app.engine.collateral import process_collateral_executions
from app.engine.client_generator import generate_client_queue, generate_returning_clients
from app.engine.credit_committee import process_end_of_day_credit_committee
from app.engine.credit_cards import process_daily_credit_cards
from app.engine.employee_targets import evaluate_weekly_targets, generate_weekly_targets
from app.engine.economy import apply_active_events, generate_random_event, update_economy
from app.engine.financial_statements import generate_balance_sheet, generate_regulatory_snapshot
from app.engine.government_bonds import mark_to_market
from app.engine.goals import generate_weekly_goals
from app.engine.insurance_cdb import process_daily_cdb, process_daily_insurance
from app.engine.internal_score import update_internal_scores
from app.engine.loan_payments import process_automatic_collection, process_daily_payments
from app.engine.npc_autonomy import process_all_npc_actions
from app.engine.pld import calculate_alerts_per_week, generate_suspicious_activity, get_bank_clients, process_expired_alerts
from app.engine.provisioning import calculate_total_provision, reclassify_by_overdue
from app.engine.simulation_queue import _close_pending_clients, _create_clients_for_period
from app.engine.simulation_reports import end_of_day_summary, end_of_week_report
from app.engine.simulation_state import get_session_state
from app.engine.treasury import calculate_cash_flow_projection, process_compulsory_reserve
from app.models.bank import Bank
from app.models.client import Client
from app.models.employee import Employee
from app.models.game import GameEvent, GameSession
from app.models.loan import DailyProfitSnapshot, Product
from app.models.renegotiation import RenegotiationCase


def advance_period(db: Session, session_id: int) -> dict:
    session = db.execute(
        select(GameSession)
        .options(joinedload(GameSession.bank).joinedload(Bank.agencies), joinedload(GameSession.goals), joinedload(GameSession.events))
        .where(GameSession.id == session_id)
    ).unique().scalar_one_or_none()
    if session is None:
        raise ValueError("Session not found")

    _close_pending_clients(db, session)
    new_clients: list[Client] = []
    summary = None
    week_report = None
    event: GameEvent | None = None
    committee_results: list[dict] = []
    npc_results: dict[str, list[dict]] = {"teller": [], "analyst": [], "manager": [], "director": []}
    current_abs_day = get_absolute_day(session.week_number, session.current_day)

    apply_active_events(session)
    npc_results = process_all_npc_actions(
        db=db,
        bank=session.bank,
        session_id=session.id,
        current_day=current_abs_day,
        current_period=session.current_period,
    )

    if session.current_period == "morning":
        session.current_period = "afternoon"
        new_clients = _create_clients_for_period(db, session, session.current_day, session.current_period)
    else:
        committee_results = process_end_of_day_credit_committee(db, session)
        update_internal_scores(db, session)
        payment_summary = process_daily_payments(
            db=db,
            bank_id=session.bank_id,
            current_day=session.current_day,
            economic_scenario=session.economic_scenario,
            selic_rate=session.selic_rate,
        )
        reclassify_by_overdue(db, session.bank_id)
        collateral_stats = process_collateral_executions(db, session.bank_id, session.current_day)
        session.bank.capital = round(session.bank.capital + float(collateral_stats["total_recovered"]), 2)
        update_all_behavioral_scores(db, session.bank_id)
        total_provision = calculate_total_provision(db, session.bank_id)
        abs_day = current_abs_day
        card_summary = process_daily_credit_cards(db=db, bank_id=session.bank_id, current_day=abs_day)
        collection_summary = process_automatic_collection(db=db, bank_id=session.bank_id, current_day=session.current_day)
        movements = simulate_daily_movements(db=db, bank_id=session.bank_id, current_day=session.current_day)
        net_movement = round(movements["total_deposited"] - movements["total_withdrawn"], 2)
        session.bank.capital = round(session.bank.capital + net_movement, 2)
        session.bank.deposit_liabilities = round(session.bank.deposit_liabilities + net_movement, 2)
        insurance_summary = process_daily_insurance(db=db, bank_id=session.bank_id, current_day=abs_day)
        cdb_summary = process_daily_cdb(db=db, bank_id=session.bank_id, current_day=abs_day)
        pension_summary = process_daily_pension(db=db, bank_id=session.bank_id, current_day=abs_day, selic_rate=session.selic_rate)
        renegotiated_cases = db.scalars(
            select(RenegotiationCase).where(
                RenegotiationCase.bank_id == session.bank_id,
                RenegotiationCase.status == "accepted",
                RenegotiationCase.created_day == session.current_day,
                RenegotiationCase.week_number == session.week_number,
            )
        ).all()
        summary = end_of_day_summary(db, session_id)
        summary["revenue"] = round(summary["revenue"] + payment_summary["revenue"] + card_summary["revenue"], 2)
        summary["loan_revenue"] = payment_summary["revenue"]
        summary["missed_payments"] = payment_summary["missed"]
        summary["defaulted_loans"] = payment_summary["defaulted"]
        summary["paid_off_loans"] = payment_summary["paid_off"]
        summary["collection_recovered"] = collection_summary["recovered"]
        summary["collection_active"] = collection_summary["active"]
        summary["card_revenue"] = card_summary["revenue"]
        summary["overdue_cards"] = card_summary["overdue"]
        summary["defaulted_cards"] = card_summary["defaulted"]
        summary["late_fee_revenue"] = round(payment_summary.get("late_fee_revenue", 0.0), 2)
        summary["card_fee_revenue"] = round(card_summary.get("card_fee_revenue", 0.0), 2)
        summary["card_late_fee_revenue"] = round(card_summary.get("card_late_fee_revenue", 0.0), 2)
        summary["collection_cost"] = round(collection_summary.get("cost", 0.0), 2)
        summary["defaulted_loan_amount"] = round(payment_summary.get("losses", 0.0), 2)
        summary["defaulted_card_amount"] = round(card_summary.get("losses", 0.0), 2)
        summary["insurance_revenue"] = insurance_summary["revenue"]
        summary["cdb_interest_paid"] = cdb_summary["interest_paid"]
        summary["pension_admin_revenue"] = pension_summary["admin_revenue"]
        summary["renegotiated_cases"] = len(renegotiated_cases)
        summary["renegotiated_amount"] = round(sum(case.debt_amount for case in renegotiated_cases), 2)
        summary["provision_expense"] = total_provision
        summary["total_provision"] = total_provision
        summary["collateral_recovery"] = round(float(collateral_stats["total_recovered"]), 2)

        agency = session.bank.agencies[0] if session.bank.agencies else None
        agency_employees = db.scalars(select(Employee).where(Employee.agency_id == agency.id)).all() if agency else []
        total_monthly_salary = sum(employee.salary for employee in agency_employees)
        salary_expense = round(total_monthly_salary / settings.days_per_session, 2)
        session.bank.capital = round(session.bank.capital - salary_expense, 2)
        summary["salary_expense"] = salary_expense

        from app.engine.accounting import reconcile_deposit_liabilities
        from app.engine.interbank import process_daily_interbank

        reconcile_deposit_liabilities(db, session.bank)

        interbank_summary = process_daily_interbank(
            db=db,
            bank_id=session.bank_id,
            selic_rate=session.selic_rate,
            current_day=session.current_day,
            week_number=session.week_number,
        )
        mark_to_market(db, session.bank_id, abs_day, session.selic_rate, session.inflation)
        process_compulsory_reserve(db, session.bank, abs_day)
        calculate_cash_flow_projection(db, session.bank, abs_day)
        basel_indicator = calculate_basel_index(db, session.bank, abs_day)
        pld_result = process_expired_alerts(db, session.bank_id, abs_day)
        generate_balance_sheet(db, session.bank, abs_day)
        generate_regulatory_snapshot(db, session.bank, abs_day)
        summary["interbank_interest"] = interbank_summary["overnight_interest"]
        summary["interbank_payments"] = interbank_summary["manual_payments"]
        summary["new_overnight"] = interbank_summary["new_overnight"]
        summary["basel_ratio"] = basel_indicator.basel_ratio
        summary["basel_status"] = basel_indicator.status
        summary["expired_pld_alerts"] = pld_result["expired_count"]
        summary["pld_penalties"] = pld_result["total_penalties"]

        loan_interest_revenue = payment_summary.get("revenue", 0.0)
        late_fee_revenue = payment_summary.get("late_fee_revenue", 0.0)
        card_fee_revenue = card_summary.get("card_fee_revenue", 0.0)
        card_late_fee_revenue = card_summary.get("card_late_fee_revenue", 0.0)
        collection_cost_val = collection_summary.get("cost", 0.0)
        total_rev = (
            loan_interest_revenue
            + late_fee_revenue
            + card_fee_revenue
            + card_late_fee_revenue
            + insurance_summary["revenue"]
            + pension_summary["admin_revenue"]
        )
        interbank_cost = interbank_summary["overnight_interest"] + interbank_summary["manual_payments"]
        campaign_result = process_daily_campaign(db, session.bank)
        campaign_cost = 0.0 if campaign_result is None else float(campaign_result["daily_cost"])
        summary["campaign_cost"] = round(campaign_cost, 2)
        total_cost_val = (
            collection_cost_val
            + salary_expense
            + cdb_summary["interest_paid"]
            + interbank_cost
            + total_provision
            + campaign_cost
        )

        db.add(
            DailyProfitSnapshot(
                bank_id=session.bank_id,
                day=session.current_day,
                week_number=session.week_number,
                loan_interest_revenue=round(loan_interest_revenue, 2),
                late_fee_revenue=round(late_fee_revenue, 2),
                card_fee_revenue=round(card_fee_revenue, 2),
                card_late_fee_revenue=round(card_late_fee_revenue, 2),
                collection_cost=round(collection_cost_val, 2),
                campaign_cost=round(campaign_cost, 2),
                total_revenue=round(total_rev, 2),
                total_cost=round(total_cost_val, 2),
                net_profit=round(total_rev - total_cost_val, 2),
                clients_served=summary.get("clients_served", 0),
                clients_left_angry=summary.get("clients_left_angry", 0),
                service_revenue=summary.get("revenue", 0.0),
                average_satisfaction=summary.get("average_satisfaction", 0.0),
                active_loans=summary.get("active_loans", 0),
                default_risk_average=summary.get("default_risk_average", 0.0),
                missed_payments=payment_summary.get("missed", 0),
                defaulted_loans=payment_summary.get("defaulted", 0),
                paid_off_loans=payment_summary.get("paid_off", 0),
                collection_recovered=round(collection_summary.get("recovered", 0.0), 2),
                card_revenue=round(card_summary.get("revenue", 0.0), 2),
                overdue_cards=card_summary.get("overdue", 0),
                defaulted_cards=card_summary.get("defaulted", 0),
                defaulted_loan_amount=round(payment_summary.get("losses", 0.0), 2),
                defaulted_card_amount=round(card_summary.get("losses", 0.0), 2),
                insurance_revenue=round(insurance_summary["revenue"], 2),
                cdb_interest_paid=round(cdb_summary["interest_paid"], 2),
                pension_admin_revenue=round(pension_summary["admin_revenue"], 2),
                renegotiated_cases=len(renegotiated_cases),
                renegotiated_amount=round(sum(case.debt_amount for case in renegotiated_cases), 2),
                salary_expense=salary_expense,
                provision_expense=round(total_provision, 2),
                total_provision=round(total_provision, 2),
                collateral_recovery=round(float(collateral_stats["total_recovered"]), 2),
            )
        )
        db.refresh(session.bank)

        if session.current_day >= settings.days_per_session:
            current_week = session.week_number
            target_result = evaluate_weekly_targets(db, session.bank_id, current_week)
            week_report = end_of_week_report(db, session_id)
            audit_type = should_trigger_audit(current_week, session.bank_id, db)
            if audit_type is not None:
                audit = run_audit(db, session.bank, audit_type, current_week, abs_day)
                if week_report is not None:
                    week_report["last_audit"] = {"type": audit.type, "result": audit.result}

            bank_clients = get_bank_clients(db, session.bank_id)
            total_clients = len(bank_clients)
            is_crisis = session.economic_scenario == "crisis"
            for _ in range(calculate_alerts_per_week(total_clients, is_crisis)):
                generate_suspicious_activity(db, session.bank_id, abs_day, bank_clients)

            latest_basel = get_latest_basel_indicator(db, session.bank_id, abs_day)
            basel_events: list[str] = []
            dividends_blocked = False
            if latest_basel is not None and latest_basel.status != "adequate":
                basel_events = apply_basel_consequences(db, session.bank, latest_basel)
                dividends_blocked = True

            increment_relationship_months(db, session.bank_id)
            session.week_number += 1
            session.current_day = 1
            update_economy(db, session)
            generate_weekly_targets(db, session.bank_id, session.week_number)

            from app.engine.competitors import simulate_competitor_turn
            from app.engine.shareholders import process_weekly_dividends, update_shareholder_satisfaction

            competitor_result = simulate_competitor_turn(db, session)
            dividend_result = (
                {"total_paid": 0, "payments": [], "blocked_by": "basel"}
                if dividends_blocked
                else process_weekly_dividends(db, session)
            )
            shareholder_alerts = update_shareholder_satisfaction(db, session)

            if week_report:
                week_report["competitor_events"] = competitor_result.get("events", [])
                week_report["clients_stolen"] = competitor_result.get("clients_stolen", 0)
                week_report["dividends_paid"] = dividend_result.get("total_paid", 0)
                week_report["shareholder_alerts"] = shareholder_alerts
                week_report["basel_events"] = basel_events
                week_report["employee_targets"] = target_result

            for goal in list(session.goals):
                db.delete(goal)
            db.flush()
            db.add_all(generate_weekly_goals(session))
        else:
            session.current_day += 1

        session.current_period = "morning"
        new_clients = _create_clients_for_period(db, session, session.current_day, session.current_period)
        event = generate_random_event(session)
        if event is not None:
            db.add(event)

    session.period_time_remaining = session.timer_duration
    db.commit()
    return {
        "session": get_session_state(db, session_id),
        "new_clients": [client.id for client in new_clients],
        "event": None if event is None else {"title": event.title, "event_type": event.event_type},
        "summary": summary,
        "week_report": week_report,
        "committee_results": committee_results,
        "npc_results": npc_results,
    }


def tick_spawn_clients(db: Session, session_id: int) -> dict:
    session = db.get(GameSession, session_id)
    if session is None:
        raise ValueError("Session not found")

    if session.current_period not in ("morning", "afternoon"):
        return {"clients": [], "budget_exhausted": False}

    max_for_period = 18 if session.current_period == "morning" else 14
    waiting_count = db.scalar(
        select(func.count(Client.id)).where(
            Client.game_session_id == session_id,
            Client.session_day == session.current_day,
            Client.session_period == session.current_period,
            Client.status == "waiting",
        )
    ) or 0

    if waiting_count >= 6:
        total_period = db.scalar(
            select(func.count(Client.id)).where(
                Client.game_session_id == session_id,
                Client.session_day == session.current_day,
                Client.session_period == session.current_period,
            )
        ) or 0
        return {"clients": [], "budget_exhausted": total_period >= max_for_period}

    total_period = db.scalar(
        select(func.count(Client.id)).where(
            Client.game_session_id == session_id,
            Client.session_day == session.current_day,
            Client.session_period == session.current_period,
        )
    ) or 0
    if total_period >= max_for_period:
        return {"clients": [], "budget_exhausted": True}

    clients: list[Client] = []
    count = random.randint(2, 3)
    loan_product_ids = db.scalars(
        select(Product.id).where(
            Product.bank_id == session.bank_id,
            Product.is_active.is_(True),
            Product.product_type.in_(["personal_loan", "payroll_loan"]),
        )
    ).all()
    new_clients = [
        Client(**payload)
        for payload in generate_client_queue(
            session,
            session.current_day,
            session.current_period,
            count=count,
            loan_product_ids=loan_product_ids,
            db_session=db,
        )
    ]
    clients.extend(new_clients)

    if random.random() < 0.70:
        returning = generate_returning_clients(
            db,
            session,
            session.current_day,
            session.current_period,
        )
        if returning:
            ret = returning[0]
            existing = db.get(Client, ret["client_id"])
            if existing and existing.status != "waiting":
                existing.demand_type = ret["demand_type"]
                existing.demand_details = ret["demand_details"]
                existing.session_day = session.current_day
                existing.session_period = session.current_period
                existing.status = "waiting"
                existing.patience = random.randint(70, 100)
                existing.satisfaction = min(100, existing.satisfaction + 5)
                clients.append(existing)

    db.add_all([client for client in clients if client.id is None])
    db.commit()

    new_total = total_period + len(clients)
    return {"clients": clients, "budget_exhausted": new_total >= max_for_period}
