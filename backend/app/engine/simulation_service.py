from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.engine.accounting import (
    decrease_cdb_liabilities,
    decrease_deposit_liabilities,
    get_absolute_day,
    increase_cdb_liabilities,
    increase_deposit_liabilities,
)
from app.engine.account_utils import generate_account_number
from app.engine.advanced_products import create_pension_fund
from app.engine.client_profile import get_client_financial_base, get_financial_label, is_pj
from app.engine.credit_cards import issue_credit_card
from app.engine.goals import update_goal_progress
from app.engine.internal_score import adjust_score_for_event
from app.engine.simulation_lending import approve_loan, evaluate_loan_request
from app.engine.simulation_shared import _get_active_agency, _has_bad_credit, _is_regulatory_blocked
from app.engine.utils import clamp
from app.models.bank import Bank
from app.models.client import Account, Client
from app.models.employee import Employee
from app.models.game import GameSession
from app.models.loan import CDBInvestment, CreditCardAccount, InsurancePolicy, Loan, Product


_clamp = clamp
TRAINING_TYPES = {
    "general": {"skill_bonus": 3, "cost": 2000, "description": "Treinamento geral"},
    "credit_analysis": {"skill_bonus": 5, "cost": 5000, "specialization": "credit"},
    "customer_service": {"skill_bonus": 5, "cost": 5000, "specialization": "service"},
    "compliance_training": {"skill_bonus": 5, "cost": 5000, "specialization": "compliance"},
    "commercial": {"skill_bonus": 5, "cost": 5000, "specialization": "commercial"},
}


def _normalize_account_type(raw_type: str | None) -> str:
    account_type = (raw_type or "checking").strip().lower()
    if account_type == "salary":
        return "checking"
    if account_type not in {"checking", "savings"}:
        return "checking"
    return account_type


def train_employee(db: Session, employee: Employee, training_type: str, bank: Bank) -> dict:
    """Treina funcionario com tipo especifico."""
    config = TRAINING_TYPES.get(training_type)
    if config is None:
        raise ValueError(f"Tipo de treinamento invalido: {training_type}")

    cost = float(config["cost"])
    if bank.capital < cost:
        raise ValueError("Capital insuficiente para treinamento")

    bank.capital = round(bank.capital - cost, 2)
    employee.skill = min((employee.skill or 50) + int(config["skill_bonus"]), 100)
    employee.motivation = min((employee.motivation or 50) + 2, 100)
    employee.experience = (employee.experience or 0) + 1

    specialization = config.get("specialization")
    if specialization is not None:
        employee.specialization = str(specialization)

    db.flush()
    return {
        "employee_id": employee.id,
        "training_type": training_type,
        "new_skill": employee.skill,
        "specialization": employee.specialization,
        "cost": cost,
    }


def process_client_service(db: Session, session_id: int, client_id: int, action: dict) -> dict:
    session = db.execute(
        select(GameSession).options(joinedload(GameSession.bank).joinedload(Bank.agencies)).where(GameSession.id == session_id)
    ).unique().scalar_one_or_none()
    client = db.get(Client, client_id)
    if session is None or client is None:
        raise ValueError("Session or client not found")
    if client.game_session_id != session_id and client.bank_id != session.bank_id:
        raise ValueError("Session or client not found")

    agency = _get_active_agency(session)
    action_type = action.get("type")
    revenue = 0.0
    score_change = 0
    satisfaction_change = 0
    success = True
    extra: dict = {}

    if action_type == "open_account":
        blocked, block_reason = _is_regulatory_blocked(client, "open_account")
        if blocked:
            success = False
            score_change = -10
            satisfaction_change = -12
            extra["reason"] = block_reason or "bloqueio_regulatorio"
            extra["regulatory_block"] = True
        else:
            account_type = _normalize_account_type(action.get("account_type") or (client.demand_details or {}).get("account_type"))
            if is_pj(client) and account_type != "checking":
                raise ValueError("Pessoa juridica pode abrir apenas conta corrente")

            initial_deposit = float(
                action.get("initial_deposit", 0) or (client.demand_details or {}).get("initial_deposit", 0)
            )
            initial_deposit = round(max(0.0, initial_deposit), 2)
            existing_account = db.scalar(
                select(Account).where(Account.client_id == client.id, Account.account_type == account_type).order_by(Account.id.asc())
            )

            if existing_account is None:
                account_number = generate_account_number(db, agency.id)
                account = Account(
                    client_id=client.id,
                    agency_id=agency.id,
                    account_type=account_type,
                    account_number=account_number,
                    balance=initial_deposit,
                )
                db.add(account)
                update_goal_progress(db, session_id, "accounts_opened", 1)
                extra["account_number"] = account_number
                extra["created_new_account"] = True
            else:
                existing_account.balance = round(existing_account.balance + initial_deposit, 2)
                extra["account_number"] = existing_account.account_number
                extra["created_new_account"] = False
                extra["idempotent"] = True

            revenue = 25.0 if extra.get("created_new_account") else 0.0
            score_change = 20 if extra.get("created_new_account") else 6
            satisfaction_change = 10 if extra.get("created_new_account") else 4
            session.bank.capital = round(session.bank.capital + initial_deposit + revenue, 2)
            increase_deposit_liabilities(session.bank, initial_deposit)
            extra["account_type"] = account_type
            extra["initial_deposit"] = initial_deposit
            client.is_bank_client = True
            client.bank_id = session.bank_id
            if client.relationship_start is None:
                client.relationship_start = datetime.now(UTC).replace(tzinfo=None)
            adjust_score_for_event(client, "new_product", True)
    elif action_type == "sell_product":
        if action.get("denied"):
            score_change = -5
            satisfaction_change = -10
            extra["denied"] = True
            if _has_bad_credit(client):
                extra["credit_denial"] = True
        else:
            product = db.get(Product, action.get("product_id"))
            if product is None:
                raise ValueError("Product not found")
            blocked, block_reason = _is_regulatory_blocked(client, product.product_type)
            if blocked:
                success = False
                score_change = -6
                satisfaction_change = -8
                extra["reason"] = block_reason or "bloqueio_regulatorio"
                extra["regulatory_block"] = True
            if success:
                revenue = product.commission or 40.0
                score_change = 15
                satisfaction_change = 8
                session.bank.capital = round(session.bank.capital + revenue, 2)
                session.bank.valuation = round(session.bank.valuation + revenue * 3, 2)
                extra["product_id"] = product.id
                extra["product_type"] = product.product_type
                update_goal_progress(db, session_id, "product_sales", 1)
                adjust_score_for_event(client, "new_product", True)

            if success and product.product_type == "insurance":
                coverage = (client.demand_details or {}).get("coverage", "basic")
                premium = (client.demand_details or {}).get("monthly_price", 59.9)
                abs_day = get_absolute_day(session)
                policy = InsurancePolicy(
                    client_id=client.id,
                    product_id=product.id,
                    bank_id=session.bank_id,
                    monthly_premium=premium,
                    coverage_type=coverage,
                    started_day=abs_day,
                    last_charged_day=abs_day,
                )
                db.add(policy)
                db.flush()
                extra["policy_id"] = policy.id if policy.id else None

            if success and product.product_type == "credit_card":
                desired_limit = float(
                    action.get("credit_limit")
                    or (client.demand_details or {}).get("desired_limit", 0)
                    or round(_clamp(client.income * 1.5, 500.0, 35_000.0), 2)
                )
                abs_day = get_absolute_day(session)
                card = issue_credit_card(
                    db,
                    client=client,
                    product=product,
                    agency_id=agency.id,
                    current_day=abs_day,
                    credit_limit=desired_limit,
                    bank=session.bank,
                )
                extra["card_id"] = card.id
                extra["credit_limit"] = card.credit_limit
            elif success and product.product_type == "pension":
                monthly_contribution = float(
                    action.get("monthly_contribution")
                    or (client.demand_details or {}).get("monthly_contribution", 500.0)
                )
                maturity_months = int(
                    action.get("maturity_months")
                    or (client.demand_details or {}).get("maturity_months", 120)
                )
                if monthly_contribution <= 0:
                    raise ValueError("monthly_contribution must be positive")
                if maturity_months <= 0:
                    raise ValueError("maturity_months must be positive")

                abs_day = get_absolute_day(session)
                maturity_day = abs_day + maturity_months * 5
                pension = create_pension_fund(
                    db=db,
                    client_id=client.id,
                    product_id=product.id,
                    bank_id=session.bank_id,
                    monthly_contribution=monthly_contribution,
                    maturity_day=maturity_day,
                    current_day=abs_day,
                )
                db.flush()
                extra["pension_id"] = pension.id
                extra["monthly_contribution"] = monthly_contribution
                extra["maturity_months"] = maturity_months

            if success:
                upsell_ids = action.get("upsell_ids") or []
                upsell_revenue = 0.0
                for uid in upsell_ids:
                    upsell_product = db.get(Product, uid)
                    if upsell_product is None:
                        continue
                    upsell_revenue += upsell_product.commission or 30.0
                    update_goal_progress(db, session_id, "product_sales", 1)
                    if upsell_product.product_type == "credit_card":
                        upsell_limit = round(_clamp(client.income * 1.2, 500.0, 25_000.0), 2)
                        abs_day = get_absolute_day(session)
                        upsell_card = issue_credit_card(
                            db,
                            client=client,
                            product=upsell_product,
                            agency_id=agency.id,
                            current_day=abs_day,
                            credit_limit=upsell_limit,
                            bank=session.bank,
                        )
                        extra.setdefault("upsell_card_ids", []).append(upsell_card.id)
                if upsell_revenue > 0:
                    revenue += upsell_revenue
                    session.bank.capital = round(session.bank.capital + upsell_revenue, 2)
                    extra["upsell_count"] = len(upsell_ids)
    elif action_type == "approve_loan":
        blocked, block_reason = _is_regulatory_blocked(client, "loan_request")
        if blocked:
            success = False
            score_change = -10
            satisfaction_change = -12
            extra["reason"] = block_reason or "bloqueio_regulatorio"
            extra["regulatory_block"] = True
            evaluation = {"approved": False, "reasons": [extra["reason"]]}
            extra["evaluation"] = evaluation
        else:
            product_id = int(action["product_id"])
            amount = float(action["amount"])
            raw_term = action.get("term") or action.get("term_months")
            if raw_term is None:
                raise ValueError("Loan term not provided")
            term = int(raw_term)
            skip_eval = bool(action.get("skip_evaluation"))
            collateral_type = str(action.get("collateral_type") or "none")
            collateral_value = float(action.get("collateral_value") or 0.0)
            collateral_description = str(action.get("collateral_description") or "")
            evaluation = evaluate_loan_request(
                db,
                client_id,
                product_id,
                amount,
                term,
                collateral_type=collateral_type,
                collateral_value=collateral_value,
                collateral_description=collateral_description,
            )
            if not evaluation["approved"] and not skip_eval:
                success = False
                score_change = -8
                satisfaction_change = -10
                extra["evaluation"] = evaluation
            else:
                product = db.get(Product, product_id)
                if product is None:
                    raise ValueError("Product not found")
                approved_rate = float(action.get("rate") or evaluation["suggested_rate"])
                loan = approve_loan(
                    db,
                    client_id,
                    product_id,
                    amount,
                    approved_rate,
                    term,
                    collateral_type=collateral_type,
                    collateral_value=collateral_value,
                    collateral_description=collateral_description,
                )
                revenue = round((product.commission or 0.0) + (amount * 0.01), 2)
                session.bank.capital = round(session.bank.capital + revenue, 2)
                score_change = 28
                satisfaction_change = 12
                extra["loan_id"] = loan.id
                extra["evaluation"] = evaluation
                update_goal_progress(db, session_id, "loans_approved", 1)
                adjust_score_for_event(client, "new_product", True)
    elif action_type == "approve_mortgage":
        from app.engine.advanced_products import approve_mortgage, evaluate_mortgage
        from app.engine.loan_payments import create_payment_schedule

        blocked, block_reason = _is_regulatory_blocked(client, "request_mortgage")
        if blocked:
            success = False
            score_change = -10
            satisfaction_change = -12
            extra["reason"] = block_reason or "bloqueio_regulatorio"
            extra["regulatory_block"] = True
            extra["evaluation"] = {"approved": False, "reasons": [extra["reason"]]}
        else:
            product_id = int(action["product_id"])
            product = db.get(Product, product_id)
            if product is None or product.product_type != "mortgage":
                raise ValueError("Mortgage product not found")

            details = client.demand_details or {}
            property_value = float(action.get("property_value") or details.get("property_value") or 0)
            down_payment = float(action.get("down_payment") or details.get("down_payment") or 0)
            raw_term = action.get("term") or action.get("term_months") or details.get("term_months")
            if property_value <= 0:
                raise ValueError("Property value not provided")
            if raw_term is None:
                raise ValueError("Mortgage term not provided")
            term = int(raw_term)
            amortization_type = str(action.get("amortization_type") or "SAC")
            defense_override = bool(action.get("defense_override"))
            evaluation = evaluate_mortgage(
                db=db,
                client_income=get_client_financial_base(client),
                client_score=client.serasim_score or client.credit_score,
                property_value=property_value,
                down_payment=down_payment,
                term_months=term,
                selic_rate=session.selic_rate,
                bank_id=session.bank_id,
                financial_label=get_financial_label(client),
            )
            if not evaluation["approved"] and not defense_override:
                success = False
                score_change = -8
                satisfaction_change = -10
                extra["evaluation"] = evaluation
            else:
                approved_rate = float(action.get("rate") or evaluation["rate"])
                mortgage_result = approve_mortgage(
                    db=db,
                    client_id=client_id,
                    product_id=product_id,
                    property_value=property_value,
                    down_payment=down_payment,
                    rate=approved_rate,
                    term_months=term,
                    amortization_type=amortization_type,
                    agency_id=agency.id,
                    bank=session.bank,
                )
                loan = db.get(Loan, mortgage_result["loan_id"])
                if loan is not None:
                    create_payment_schedule(db, loan, session.current_day)
                revenue = round((product.commission or 0.0) + mortgage_result["appraisal_fee"], 2)
                session.bank.capital = round(session.bank.capital + (product.commission or 0.0), 2)
                score_change = 28
                satisfaction_change = 12
                extra["loan_id"] = mortgage_result["loan_id"]
                extra["loan_amount"] = mortgage_result["amount"]
                extra["amount"] = mortgage_result["amount"]
                extra["product_id"] = product.id
                extra["product_type"] = product.product_type
                extra["defense_override"] = defense_override
                extra["evaluation"] = evaluation
                update_goal_progress(db, session_id, "loans_approved", 1)
                adjust_score_for_event(client, "new_product", True)
    elif action_type == "approve_working_capital":
        from app.engine.advanced_products import evaluate_working_capital

        blocked, block_reason = _is_regulatory_blocked(client, "request_working_capital")
        if blocked:
            success = False
            score_change = -10
            satisfaction_change = -12
            extra["reason"] = block_reason or "bloqueio_regulatorio"
            extra["regulatory_block"] = True
            extra["evaluation"] = {"approved": False, "reasons": [extra["reason"]]}
        else:
            product_id = int(action["product_id"])
            product = db.get(Product, product_id)
            if product is None or product.product_type != "working_capital":
                raise ValueError("Working capital product not found")

            details = client.demand_details or {}
            amount = float(action.get("amount") or details.get("amount") or 0)
            raw_term = action.get("term") or action.get("term_months") or details.get("term_months")
            if amount <= 0:
                raise ValueError("Working capital amount not provided")
            if raw_term is None:
                raise ValueError("Working capital term not provided")
            term = int(raw_term)
            defense_override = bool(action.get("defense_override"))
            if not is_pj(client):
                raise ValueError("Capital de giro disponivel apenas para pessoa juridica")
            evaluation = evaluate_working_capital(
                db=db,
                client_income=get_client_financial_base(client),
                client_score=client.serasim_score or client.credit_score,
                amount=amount,
                term_months=term,
                selic_rate=session.selic_rate,
                bank_id=session.bank_id,
                financial_label=get_financial_label(client),
            )
            if not evaluation["approved"] and not defense_override:
                success = False
                score_change = -8
                satisfaction_change = -10
                extra["evaluation"] = evaluation
            else:
                approved_rate = float(action.get("rate") or evaluation["rate"])
                loan = approve_loan(
                    db,
                    client_id,
                    product_id,
                    amount,
                    approved_rate,
                    term,
                    collateral_type=str(action.get("collateral_type") or "none"),
                    collateral_value=float(action.get("collateral_value") or 0.0),
                    collateral_description=str(action.get("collateral_description") or ""),
                )
                revenue = round((product.commission or 0.0) + evaluation["opening_fee"], 2)
                session.bank.capital = round(session.bank.capital + revenue, 2)
                score_change = 28
                satisfaction_change = 12
                extra["loan_id"] = loan.id
                extra["loan_amount"] = amount
                extra["amount"] = amount
                extra["product_id"] = product.id
                extra["product_type"] = product.product_type
                extra["defense_override"] = defense_override
                extra["evaluation"] = evaluation
                update_goal_progress(db, session_id, "loans_approved", 1)
                adjust_score_for_event(client, "new_product", True)
    elif action_type == "deny_loan":
        score_change = -3
        satisfaction_change = -8
        if _has_bad_credit(client):
            extra["credit_denial"] = True
    elif action_type == "deposit":
        amount = float(action.get("amount") or (client.demand_details or {}).get("amount", 200.0))
        client_account = db.scalars(select(Account).where(Account.client_id == client.id).order_by(Account.balance.desc())).first()
        if client_account is None:
            success = False
            score_change = -4
            satisfaction_change = -6
            extra["reason"] = "sem_conta"
        else:
            revenue = round(amount * 0.002, 2)
            score_change = 6
            satisfaction_change = 4
            session.bank.capital = round(session.bank.capital + amount + revenue, 2)
            client_account.balance = round(client_account.balance + amount, 2)
            increase_deposit_liabilities(session.bank, amount)
            extra["amount"] = amount
    elif action_type == "withdrawal":
        amount = float(action.get("amount") or (client.demand_details or {}).get("amount", 150.0))
        client_account = db.scalars(select(Account).where(Account.client_id == client.id).order_by(Account.balance.desc())).first()
        if client_account is None or client_account.balance < amount:
            success = False
            score_change = -5
            satisfaction_change = -8
            extra["reason"] = "saldo_insuficiente" if client_account else "sem_conta"
        elif session.bank.capital < amount:
            success = False
            score_change = -10
            satisfaction_change = -15
            extra["reason"] = "banco_sem_liquidez"
        else:
            client_account.balance = round(client_account.balance - amount, 2)
            session.bank.capital = round(session.bank.capital - amount, 2)
            decrease_deposit_liabilities(session.bank, amount)
            score_change = 5
            satisfaction_change = 3
            extra["amount"] = amount
    elif action_type == "complaint":
        resolved = bool(action.get("resolved", True))
        score_change = 10 if resolved else -8
        satisfaction_change = 12 if resolved else -12
        extra["resolved"] = resolved
        adjust_score_for_event(client, "complaint_resolved" if resolved else "complaint", resolved)
    elif action_type == "increase_limit":
        card_id = action.get("card_id") or (client.demand_details or {}).get("card_id")
        new_limit_val = action.get("new_limit")
        denied = bool(action.get("denied", False))
        if denied:
            score_change = -3
            satisfaction_change = -5
            extra["denied"] = True
            if _has_bad_credit(client):
                extra["credit_denial"] = True
        else:
            blocked, block_reason = _is_regulatory_blocked(client, "credit_card")
            if blocked:
                success = False
                score_change = -6
                satisfaction_change = -8
                extra["reason"] = block_reason or "bloqueio_regulatorio"
                extra["regulatory_block"] = True
                denied = True
            if denied:
                extra["denied"] = True
                if _has_bad_credit(client):
                    extra["credit_denial"] = True
                # Stop the branch after regulatory denial
                card_id = None
            if card_id is None and extra.get("denied"):
                pass
            else:
                if not card_id:
                    raise ValueError("card_id is required for limit increase")
                card = db.get(CreditCardAccount, card_id)
                if card is None or card.client_id != client.id:
                    raise ValueError("Card not found or does not belong to client")
                if card.status != "active":
                    raise ValueError("Card is not active")
                if new_limit_val is None or new_limit_val <= 0:
                    raise ValueError("new_limit must be positive")
                old_limit = card.credit_limit
                new_limit_val = float(new_limit_val)
                if session.bank.capital > 0:
                    cap = round(max(500.0, session.bank.capital * 0.15), 2)
                    new_limit_val = min(new_limit_val, cap)
                new_limit_val = round(max(500.0, max(card.used_amount, new_limit_val)), 2)
                card.credit_limit = new_limit_val
                score_change = 5
                satisfaction_change = 8
                extra["card_id"] = card.id
                extra["old_limit"] = old_limit
                extra["new_limit"] = new_limit_val
                extra["credit_limit"] = new_limit_val
    elif action_type == "invest_cdb":
        if action.get("denied"):
            score_change = -3
            satisfaction_change = -8
            extra["denied"] = True
        else:
            blocked, block_reason = _is_regulatory_blocked(client, "invest_cdb")
            if blocked:
                success = False
                score_change = -6
                satisfaction_change = -8
                extra["reason"] = block_reason or "bloqueio_regulatorio"
                extra["regulatory_block"] = True
                amount = 0.0
                term_days = 0
            else:
                amount = float(action.get("amount") or (client.demand_details or {}).get("amount", 1000.0))
                term_days = int(action.get("term") or (client.demand_details or {}).get("term_days", 30))
            desired_rate_pct = float(action.get("desired_rate_pct") or (client.demand_details or {}).get("desired_rate_pct", 100.0))
            desired_rate_pct = round(_clamp(desired_rate_pct, 90.0, 120.0), 2)
            term_days = int(_clamp(term_days, 30, 1080)) if term_days else 30
            client_account = db.scalars(select(Account).where(Account.client_id == client.id).order_by(Account.balance.desc())).first()
            min_reserve = max(300.0, get_client_financial_base(client) * 0.1)
            if not success:
                pass
            elif client_account is None or client_account.balance < 500:
                success = False
                score_change = -2
                satisfaction_change = -5
                extra["reason"] = "sem_conta" if client_account is None else "saldo_insuficiente"
            elif client.risk_profile == "high" and term_days > 365:
                success = False
                score_change = -2
                satisfaction_change = -4
                extra["reason"] = "prazo_incompativel_com_perfil"
            elif client_account.balance - amount < min_reserve:
                success = False
                score_change = -2
                satisfaction_change = -4
                extra["reason"] = "reserva_minima_insuficiente"
            else:
                amount = round(max(500.0, amount), 2)
                amount = min(amount, round(client_account.balance - min_reserve, 2))
                if amount < 500.0:
                    success = False
                    score_change = -2
                    satisfaction_change = -4
                    extra["reason"] = "valor_minimo_nao_atingido"
                else:
                    client_account.balance = round(client_account.balance - amount, 2)
                    decrease_deposit_liabilities(session.bank, amount)
                    increase_cdb_liabilities(session.bank, amount)
                    abs_day = get_absolute_day(session)
                    annual_rate = round((session.selic_rate * (desired_rate_pct / 100.0)) / 100.0, 6)
                    cdb = CDBInvestment(
                        client_id=client.id,
                        bank_id=session.bank_id,
                        amount=amount,
                        annual_rate=annual_rate,
                        started_day=abs_day,
                        maturity_day=abs_day + term_days,
                    )
                    db.add(cdb)
                    db.flush()
                    revenue = round(amount * 0.001, 2)
                    session.bank.capital = round(session.bank.capital + revenue, 2)
                    score_change = 12
                    satisfaction_change = 8
                    extra["cdb_id"] = cdb.id if cdb.id else None
                    extra["amount"] = amount
                    extra["annual_rate"] = round(annual_rate * 100, 2)
                    extra["desired_rate_pct"] = desired_rate_pct
                    extra["term_days"] = term_days
                    extra["maturity_day"] = abs_day + term_days
                    update_goal_progress(db, session_id, "product_sales", 1)
    else:
        raise ValueError("Unsupported action")

    client.status = "served"
    client.served_at = datetime.now(UTC).replace(tzinfo=None)
    client.satisfaction = int(_clamp(client.satisfaction + satisfaction_change, 0, 100))
    session.score += score_change

    mood_penalty = 0
    if client.patience < 20:
        mood_penalty = -3
    elif client.patience < 40:
        mood_penalty = -1
    rep_change = satisfaction_change / 5
    if extra.get("credit_denial") and rep_change < 0:
        rep_change = 0
        mood_penalty = 0
    session.bank.reputation = int(_clamp(session.bank.reputation + rep_change + mood_penalty, 0, 100))

    update_goal_progress(db, session_id, "clients_served", 1)
    if revenue:
        update_goal_progress(db, session_id, "revenue", revenue)

    details = dict(client.demand_details or {})
    details["service_result"] = {
        "success": success,
        "action_type": action_type,
        "score_change": score_change,
        "satisfaction_change": satisfaction_change,
        "revenue": round(revenue, 2),
        **extra,
    }
    client.demand_details = details

    base_messages = {
        "open_account": "Conta aberta com sucesso",
        "sell_product": "Produto vendido com sucesso",
        "deny_loan": "Emprestimo negado",
        "deposit": "Deposito processado",
        "increase_limit": "Limite atualizado com sucesso",
        "invest_cdb": "Investimento CDB realizado com sucesso",
    }
    reason_messages = {
        "bloqueio_regulatorio": "Operacao bloqueada por compliance",
        "reserva_minima_insuficiente": "Operacao negada para preservar reserva minima",
        "prazo_incompativel_com_perfil": "Prazo nao compativel com o perfil de risco do cliente",
        "valor_minimo_nao_atingido": "Valor minimo para CDB nao atingido",
    }
    if action_type == "approve_loan":
        message = "Emprestimo aprovado" if success else "Emprestimo negado pela analise"
    elif action_type == "approve_mortgage":
        message = "Financiamento aprovado" if success else "Financiamento negado pela analise"
    elif action_type == "approve_working_capital":
        message = "Capital de giro aprovado" if success else "Capital de giro negado pela analise"
    elif action_type == "open_account":
        message = "Conta aberta com sucesso" if success else reason_messages.get(extra.get("reason"), "Abertura de conta negada")
    elif action_type == "sell_product":
        if extra.get("denied"):
            message = "Produto negado"
        elif not success:
            message = reason_messages.get(extra.get("reason"), "Venda de produto negada")
        else:
            message = "Produto vendido com sucesso"
    elif action_type == "withdrawal":
        message = "Saque realizado" if success else "Saldo insuficiente"
    elif action_type == "deposit":
        message = "Deposito processado" if success else "Cliente sem conta para deposito"
    elif action_type == "complaint":
        message = "Reclamacao resolvida" if extra.get("resolved") else "Reclamacao encaminhada"
    elif action_type == "increase_limit":
        message = "Limite atualizado" if not extra.get("denied") else "Aumento de limite negado"
    elif action_type == "invest_cdb":
        if extra.get("denied"):
            message = "Investimento CDB negado"
        elif not success:
            message = reason_messages.get(extra.get("reason"), "Investimento CDB negado")
        else:
            message = "Investimento CDB realizado com sucesso"
    else:
        message = base_messages.get(action_type, "Acao processada")

    # Track campaign revenue
    if success and revenue > 0:
        from app.engine.campaigns import register_campaign_revenue
        register_campaign_revenue(db, session.bank_id, action_type, revenue)

    db.commit()
    return {
        "success": success,
        "score_change": score_change,
        "satisfaction_change": satisfaction_change,
        "revenue": round(revenue, 2),
        "message": message,
        **extra,
    }

