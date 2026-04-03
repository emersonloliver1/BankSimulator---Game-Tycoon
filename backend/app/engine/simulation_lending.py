from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from datetime import UTC, datetime

from app.engine.account_utils import generate_account_number
from app.engine.accounting import increase_deposit_liabilities
from app.engine.collateral import create_collateral, validate_collateral
from app.engine.client_profile import get_client_financial_base, is_pj
from app.engine.internal_score import get_effective_credit_score
from app.engine.loan_payments import create_payment_schedule
from app.engine.provisioning import create_risk_classification
from app.engine.simulation_shared import _calculate_monthly_payment, _get_active_agency, _is_regulatory_blocked
from app.models.bank import Bank
from app.models.client import Account, Client
from app.models.game import GameSession
from app.models.loan import Loan, Product
from app.models.policy import BankPolicy


def _format_numeric_reason(value: float | int) -> str:
    numeric = float(value)
    if numeric.is_integer():
        return str(int(numeric))
    return str(numeric)


def evaluate_loan_request(
    db: Session,
    client_id: int,
    product_id: int,
    amount: float,
    term: int,
    collateral_type: str = "none",
    collateral_value: float = 0.0,
    collateral_description: str = "",
) -> dict:
    client = db.get(Client, client_id)
    product = db.get(Product, product_id)
    if client is None or product is None:
        raise ValueError("Client or product not found")
    if product.product_type not in {"personal_loan", "payroll_loan"}:
        raise ValueError("Product is not a loan product")
    if is_pj(client) and product.product_type == "payroll_loan":
        return {
            "approved": False,
            "risk_score": 0.0,
            "suggested_rate": product.interest_rate,
            "monthly_payment": 0.0,
            "reasons": ["Consignado disponivel apenas para pessoa fisica"],
            "policy_applied": {
                "min_score": 0,
                "min_income": 0,
                "max_credit_grade": None,
                "max_credit_amount": 0,
            },
        }
    blocked, block_reason = _is_regulatory_blocked(client, "loan_request")
    if blocked:
        return {
            "approved": False,
            "risk_score": 0.0,
            "suggested_rate": product.interest_rate,
            "monthly_payment": 0.0,
            "reasons": [block_reason or "bloqueio_regulatorio"],
            "policy_applied": {
                "min_score": 0,
                "min_income": 0,
                "max_credit_grade": None,
                "max_credit_amount": 0,
            },
        }

    session = db.get(GameSession, client.game_session_id)
    if session is None:
        raise ValueError("Session not found")

    policy = db.scalar(select(BankPolicy).where(BankPolicy.bank_id == session.bank_id))
    reasons: list[str] = []
    approved = True
    effective_score = get_effective_credit_score(client)

    if policy:
        if product.product_type == "payroll_loan":
            min_score = policy.min_score_payroll_loan
            min_income = policy.min_income_payroll_loan
        else:
            min_score = policy.min_score_personal_loan
            min_income = policy.min_income_personal_loan
    else:
        min_score = product.min_credit_score
        min_income = product.min_income

    score_to_check = effective_score
    client_income = get_client_financial_base(client)
    financial_label = "faturamento" if is_pj(client) else "renda"

    if score_to_check < min_score:
        approved = False
        reasons.append(
            f"score ({_format_numeric_reason(score_to_check)}) abaixo do minimo da politica ({min_score})"
        )
    if client_income < min_income:
        approved = False
        reasons.append(f"{financial_label} ({client_income:.0f}) abaixo do minimo da politica ({min_income:.0f})")

    serasim_data = client.serasim_data or {}
    grade = (serasim_data.get("grade") or "E").upper()
    max_credit = 0.0
    if policy and client.serasim_data:
        max_credit = float(getattr(policy, f"max_credit_score_{grade.lower()}", 0) or 0)
        if max_credit > 0 and amount > max_credit:
            approved = False
            reasons.append(f"valor ({amount:.0f}) acima do limite para faixa {grade} ({max_credit:.0f})")

    base_rate = product.interest_rate + max(0.0, (session.selic_rate - 10.0) * 0.35)
    risk_score = round(
        ((1000 - score_to_check) * 0.08)
        + max(0.0, ((amount / max(client_income, 1.0)) - 8.0) * 4)
        + ({"low": 5, "medium": 15, "high": 30}[client.risk_profile])
        + ({"growth": -4, "stable": 0, "recession": 8, "crisis": 15}[session.economic_scenario]),
        2,
    )
    collateral_info = None
    if collateral_type and collateral_type != "none":
        collateral_check = validate_collateral(collateral_type, collateral_value, amount)
        collateral_info = {
            "type": collateral_type,
            "appraised_value": round(collateral_value, 2),
            "ltv_ratio": float(collateral_check["ltv"]),
            "rate_discount": float(collateral_check["rate_discount"]),
            "max_amount": float(collateral_check["max_amount"]),
            "description": collateral_description,
            "valid": bool(collateral_check["valid"]),
        }
        if not bool(collateral_check["valid"]):
            approved = False
            reasons.append(
                f"colateral invalido para o valor solicitado (LTV {float(collateral_check['ltv']) * 100:.1f}% "
                f"> max {float(collateral_check['max_ltv']) * 100:.1f}%)"
            )
    rate_discount = 0.0 if collateral_info is None else float(collateral_info["rate_discount"])
    suggested_rate = round(max(0.1, base_rate + (risk_score / 40) - rate_discount), 2)
    monthly_payment = _calculate_monthly_payment(amount, suggested_rate, term)

    existing_loans = db.scalars(
        select(Loan).where(Loan.client_id == client_id, Loan.status.in_(["active", "overdue"]))
    ).all()
    existing_commitment = sum(loan.monthly_payment for loan in existing_loans)
    total_commitment = existing_commitment + monthly_payment

    if total_commitment > client_income * 0.35:
        approved = False
        if existing_commitment > 0:
            reasons.append(
                f"{financial_label} comprometido: parcelas existentes R${existing_commitment:.0f} "
                f"+ nova R${monthly_payment:.0f} = R${total_commitment:.0f} "
                f"(>{client_income * 0.35:.0f}, 35% do {'faturamento' if is_pj(client) else 'da renda'})"
            )
        else:
            reasons.append(f"parcela compromete mais de 35% do {'faturamento' if is_pj(client) else 'da renda'}")
    if amount > client_income * 15:
        approved = False
        reasons.append("valor solicitado acima do limite recomendado")

    if approved:
        reasons.append("perfil enquadrado nas politicas de credito")

    return {
        "approved": approved,
        "risk_score": risk_score,
        "suggested_rate": suggested_rate,
        "monthly_payment": monthly_payment,
        "reasons": reasons,
        "policy_applied": {
            "min_score": min_score,
            "min_income": min_income,
            "max_credit_grade": grade,
            "max_credit_amount": max_credit,
        },
        "collateral": collateral_info,
    }


def approve_loan(
    db: Session,
    client_id: int,
    product_id: int,
    amount: float,
    rate: float,
    term: int,
    *,
    collateral_type: str = "none",
    collateral_value: float = 0.0,
    collateral_description: str = "",
) -> Loan:
    client = db.get(Client, client_id)
    product = db.get(Product, product_id)
    if client is None or product is None:
        raise ValueError("Client or product not found")

    session = db.execute(
        select(GameSession).options(joinedload(GameSession.bank).joinedload(Bank.agencies)).where(GameSession.id == client.game_session_id)
    ).unique().scalar_one_or_none()
    if session is None:
        raise ValueError("Session not found")

    agency = _get_active_agency(session)
    client_account = db.scalar(select(Account).where(Account.client_id == client_id).order_by(Account.balance.desc()))
    if client_account is None:
        client_account = Account(
            client_id=client.id,
            agency_id=agency.id,
            account_type="checking",
            account_number=generate_account_number(db, agency.id),
            balance=0.0,
        )
        db.add(client_account)
        if not client.is_bank_client:
            client.is_bank_client = True
        client.bank_id = session.bank_id
        if client.relationship_start is None:
            client.relationship_start = datetime.now(UTC).replace(tzinfo=None)
        db.flush()
    monthly_payment = _calculate_monthly_payment(amount, rate, term)
    loan = Loan(
        client_id=client_id,
        product_id=product_id,
        agency_id=agency.id,
        amount=amount,
        interest_rate=rate,
        term_months=term,
        monthly_payment=monthly_payment,
        status="active",
        remaining_balance=amount,
    )
    db.add(loan)
    session.bank.capital = round(session.bank.capital - amount, 2)
    session.bank.valuation = round(session.bank.valuation + (amount * (rate / 100)), 2)
    db.flush()
    has_collateral = bool(collateral_type and collateral_type != "none" and collateral_value > 0)
    if has_collateral:
        create_collateral(
            db,
            session.bank_id,
            loan.id,
            collateral_type,
            collateral_value,
            amount,
            collateral_description,
        )
    create_risk_classification(
        db,
        session.bank_id,
        loan_id=loan.id,
        credit_score=client.behavioral_score or client.credit_score,
        has_collateral=has_collateral,
    )
    create_payment_schedule(db, loan, session.current_day)

    if client_account is not None:
        client_account.balance = round(client_account.balance + amount, 2)
        increase_deposit_liabilities(session.bank, amount)

    return loan
