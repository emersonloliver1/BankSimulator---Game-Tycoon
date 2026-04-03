from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.engine.account_utils import generate_account_number
from app.engine.collateral import validate_collateral
from app.engine.client_profile import get_client_financial_base, is_pj
from app.engine.internal_score import get_effective_credit_score
from app.engine.provisioning import RATING_TABLE, get_initial_rating
from app.engine.registration import complete_registration
from app.engine.simulation_service import process_client_service
from app.models.bank import Bank
from app.models.client import Account, Client
from app.models.credit_committee import CreditCommitteeCase
from app.models.game import GameSession
from app.models.loan import Loan, Product
from app.models.policy import BankPolicy

ANALYSIS_FEE = 150.0
IMMEDIATE_APPROVAL_THRESHOLD = 75.0
PENDING_THRESHOLD = 45.0
FINAL_APPROVAL_THRESHOLD = 60.0
RISK_BUDGET_MULTIPLIER = {
    "growth": 1.05,
    "stable": 1.0,
    "recession": 0.8,
    "crisis": 0.6,
}
COMPANY_SIZE_FACTORS = {
    "mei": 5.0,
    "micro": 7.0,
    "pequena": 8.0,
    "media": 10.0,
}


def determine_authority_level(amount: float) -> str:
    """Define a alcada responsavel pela decisao."""
    if amount <= 50_000:
        return "analyst"
    if amount <= 500_000:
        return "manager"
    return "committee"


def calculate_total_debt(db: Session, client: Client) -> float:
    """Consolida divida interna e externa conhecida do cliente."""
    internal_loans = db.scalars(
        select(Loan).where(Loan.client_id == client.id, Loan.status.in_(["active", "overdue", "defaulted"]))
    ).all()
    internal_total = sum(float(loan.remaining_balance or loan.amount or 0.0) for loan in internal_loans)
    external_total = sum(
        float(item.get("amount", 0.0) or 0.0)
        for item in (client.serasim_data or {}).get("debts", [])
    )
    return round(internal_total + external_total, 2)


def generate_parecer_tecnico(
    db: Session,
    client: Client,
    amount: float,
    term: int,
    rate: float,
    collateral_type: str = "none",
) -> str:
    """Gera parecer tecnico resumido para o caso."""
    del db

    financial_base = get_client_financial_base(client)
    monthly_payment = _calculate_installment(amount, rate / 12.0, term)
    commitment = client.income_commitment_ratio or 0.0
    post_commitment = commitment + (monthly_payment / max(financial_base, 1.0))
    score = get_effective_credit_score(client)
    proposed_rating = get_initial_rating(score, collateral_type != "none")

    parecer = (
        "PARECER TECNICO\n"
        f"Cliente: {client.name}\n"
        f"Base financeira: R$ {financial_base:,.2f}\n"
        f"Score considerado: {score:.0f}\n"
        f"Comprometimento atual: {commitment * 100:.1f}%\n"
        f"Comprometimento pos-operacao: {post_commitment * 100:.1f}%\n"
        f"Capacidade de pagamento: R$ {financial_base - (financial_base * commitment):,.2f}/mes\n"
        f"Parcela proposta: R$ {monthly_payment:,.2f}/mes\n"
        f"Garantia: {collateral_type}\n"
        f"Rating proposto: {proposed_rating}\n"
    )

    if post_commitment > 0.35:
        parecer += "ALERTA: Comprometimento pos-operacao acima de 35%.\n"
    if score < 400:
        parecer += "ALERTA: Score abaixo de 400 - risco elevado.\n"

    recommendation = "APROVAR" if score >= 500 and post_commitment <= 0.40 else "NEGAR"
    parecer += f"RECOMENDACAO: {recommendation}\n"
    return parecer


def submit_credit_committee_case(db: Session, session: GameSession, client: Client, payload: dict[str, Any]) -> dict[str, Any]:
    evaluation = _evaluate_case(db, session, client, payload)
    queue_position = _next_queue_position(db, session.id)
    case = CreditCommitteeCase(
        session_id=session.id,
        bank_id=session.bank_id,
        client_id=client.id,
        demand_type=evaluation["demand_type"],
        product_type=evaluation["product_type"],
        person_type="pj" if is_pj(client) else "pf",
        status=evaluation["status"],
        submitted_day=session.current_day,
        submitted_period=session.current_period,
        requested_terms=evaluation["requested_terms"],
        recommended_terms=evaluation["recommended_terms"],
        metrics_snapshot=evaluation["metrics_snapshot"],
        reasons=evaluation["reasons"],
        committee_score=evaluation["committee_score"],
        hard_veto=evaluation["hard_veto"],
        authority_level=evaluation["authority_level"],
        income_commitment=evaluation["income_commitment"],
        total_debt=evaluation["total_debt"],
        payment_capacity=evaluation["payment_capacity"],
        provision_impact=evaluation["provision_impact"],
        risk_classification=evaluation["risk_classification"],
        parecer_tecnico=evaluation["parecer_tecnico"],
    )
    db.add(case)
    db.flush()

    result: dict[str, Any] = {
        "case_id": case.id,
        "status": case.status,
        "committee_score": case.committee_score,
        "requires_end_of_day": case.status == "pending_analysis",
        "recommended_terms": case.recommended_terms,
        "requested_terms": case.requested_terms,
        "reasons": case.reasons,
        "analysis_fee": 0.0,
        "product_type": case.product_type,
        "client_id": client.id,
        "client_name": client.name,
        "committee_meta": _build_committee_meta(
            status=case.status,
            queue_position=queue_position if case.status == "pending_analysis" else None,
        ),
    }

    if case.status == "approved_immediate":
        execution = _execute_case(db, session.id, client.id, case)
        case.execution_result = execution
        case.resolved_day = session.current_day
        case.resolved_at = _now()
        db.flush()
        result["execution_result"] = execution
    elif case.status == "pending_analysis":
        session.bank.capital = round(session.bank.capital - ANALYSIS_FEE, 2)
        _mark_client_as_closed(db, session, client)
        result["analysis_fee"] = ANALYSIS_FEE
    else:
        _mark_client_as_closed(db, session, client)

    db.flush()
    return result


def list_pending_credit_committee_cases(db: Session, session_id: int) -> list[dict[str, Any]]:
    cases = db.execute(
        select(CreditCommitteeCase)
        .options(joinedload(CreditCommitteeCase.client))
        .where(
            CreditCommitteeCase.session_id == session_id,
            CreditCommitteeCase.status == "pending_analysis",
        )
        .order_by(CreditCommitteeCase.submitted_day.asc(), CreditCommitteeCase.id.asc())
    ).unique().scalars().all()
    return [_serialize_case(case) for case in cases]


def process_end_of_day_credit_committee(db: Session, session: GameSession) -> list[dict[str, Any]]:
    cases = db.execute(
        select(CreditCommitteeCase)
        .options(joinedload(CreditCommitteeCase.client))
        .where(
            CreditCommitteeCase.session_id == session.id,
            CreditCommitteeCase.status == "pending_analysis",
        )
        .order_by(CreditCommitteeCase.committee_score.desc(), CreditCommitteeCase.submitted_day.asc(), CreditCommitteeCase.id.asc())
    ).unique().scalars().all()
    if not cases:
        return []

    available_budget = max(0.0, session.bank.capital * 0.15 * RISK_BUDGET_MULTIPLIER.get(session.economic_scenario, 1.0))
    results: list[dict[str, Any]] = []
    for case in cases:
        exposure = float((case.recommended_terms or {}).get("exposure_amount") or 0.0)
        final_status = "approved_final"
        reasons = list(case.reasons or [])

        if case.hard_veto or case.committee_score < FINAL_APPROVAL_THRESHOLD:
            final_status = "rejected_final"
            reasons.append("Comite encerrou o caso com reprova final")
        elif exposure > available_budget:
            final_status = "rejected_final"
            reasons.append("Limite diario do comite esgotado para o apetite de risco do banco")
        else:
            execution = _execute_case(db, session.id, case.client_id, case)
            case.execution_result = execution
            available_budget = max(0.0, available_budget - exposure)
            reasons.append("Comite aprovou o caso no fechamento do dia")

        case.status = final_status
        case.reasons = reasons
        case.resolved_day = session.current_day
        case.resolved_at = _now()
        db.flush()
        results.append(_serialize_case(case))

    return results


def _evaluate_case(db: Session, session: GameSession, client: Client, payload: dict[str, Any]) -> dict[str, Any]:
    policy = db.scalar(select(BankPolicy).where(BankPolicy.bank_id == session.bank_id))
    serasim_data = client.serasim_data or {}
    demand_type = str(payload.get("demand_type") or client.demand_type)
    product = _get_product(db, session.bank_id, payload.get("product_id"))
    product_type = _resolve_product_type(demand_type, product, payload)
    financial_base = get_client_financial_base(client)
    income_verified = bool(client.income_verified)
    declared_base = get_client_financial_base(client, verified=False)
    verified_base = float(client.actual_income or declared_base)
    score = get_effective_credit_score(client)
    grade = str(serasim_data.get("grade") or _grade_from_score(score))
    debts = serasim_data.get("debts", [])
    total_external_debt = float(sum(float(item.get("amount", 0) or 0) for item in debts))
    overdue_external = [item for item in debts if item.get("status") == "overdue"]
    active_loans = db.scalars(
        select(Loan).where(Loan.client_id == client.id, Loan.status.in_(["active", "overdue", "defaulted"]))
    ).all()
    overdue_or_defaulted_internal = [loan for loan in active_loans if loan.status in {"overdue", "defaulted"}]
    current_commitment = float(sum(float(loan.monthly_payment or 0) for loan in active_loans if loan.status in {"active", "overdue"}))

    requested_terms = _build_requested_terms(client, payload, product_type, financial_base, product)
    normalized_terms = _normalize_terms(requested_terms, product_type, score, grade, financial_base, current_commitment, serasim_data, product)
    exposure_amount = float(normalized_terms.get("amount") or normalized_terms.get("approved_limit") or normalized_terms.get("loan_amount") or 0.0)
    monthly_commitment = float(normalized_terms.get("monthly_payment") or 0.0)
    commitment_ratio = ((current_commitment + monthly_commitment) / max(financial_base, 1.0)) * 100.0
    debt_ratio = (total_external_debt / max(financial_base, 1.0)) * 100.0
    discrepancy_pct = abs(declared_base - verified_base) / max(declared_base, 1.0) * 100.0 if income_verified else 0.0

    years_in_business = int(((client.business_context or {}).get("years_in_business") or 0))
    context_score = _context_score(client, product_type)
    relationship_score = _relationship_score(client, overdue_or_defaulted_internal, active_loans)
    policy_score = _policy_fit_score(policy, product_type, score, financial_base, grade)
    payment_capacity_score = _clamp(100.0 - max(0.0, commitment_ratio - 18.0) * 2.2)
    debt_score = _clamp(100.0 - debt_ratio * 1.1 - (20.0 if overdue_external else 0.0))
    verification_score = _clamp(100.0 - discrepancy_pct * 2.0 - (20.0 if not income_verified else 0.0))
    bureau_score = _clamp((score / 1000.0) * 100.0)

    weighted_score = (
        bureau_score * 0.25
        + payment_capacity_score * 0.20
        + debt_score * 0.15
        + verification_score * 0.10
        + relationship_score * 0.10
        + policy_score * 0.10
        + context_score * 0.10
    )

    hard_veto_reasons: list[str] = []
    collateral_type = str(normalized_terms.get("collateral_type") or "none")
    collateral_value = float(normalized_terms.get("collateral_value") or 0.0)
    collateral_check = validate_collateral(collateral_type, collateral_value, exposure_amount)
    if collateral_type != "none" and not bool(collateral_check["valid"]):
        hard_veto_reasons.append("Garantia informada nao suporta o valor solicitado")
    if serasim_data.get("is_negative", False):
        hard_veto_reasons.append("Cliente negativado no bureau")
    if discrepancy_pct > 30:
        hard_veto_reasons.append("Divergencia superior a 30% entre base declarada e comprovada")
    if product_type == "working_capital" and not is_pj(client):
        hard_veto_reasons.append("Capital de giro disponivel apenas para pessoa juridica")
    if overdue_or_defaulted_internal:
        hard_veto_reasons.append("Cliente possui exposicao vencida ou inadimplida no banco")
    if not normalized_terms.get("is_valid", True):
        hard_veto_reasons.append("Dados minimos da operacao estao incompletos")

    reasons = _build_reasons(
        client=client,
        product_type=product_type,
        score=score,
        grade=grade,
        commitment_ratio=commitment_ratio,
        debt_ratio=debt_ratio,
        discrepancy_pct=discrepancy_pct,
        years_in_business=years_in_business,
        hard_veto_reasons=hard_veto_reasons,
    )

    committee_score = round(0.0 if hard_veto_reasons else weighted_score, 2)
    if hard_veto_reasons or committee_score < PENDING_THRESHOLD:
        status = "rejected_immediate"
    elif committee_score >= IMMEDIATE_APPROVAL_THRESHOLD:
        status = "approved_immediate"
    else:
        status = "pending_analysis"

    metrics_snapshot = {
        "bureau_score": round(bureau_score, 2),
        "payment_capacity_score": round(payment_capacity_score, 2),
        "debt_score": round(debt_score, 2),
        "verification_score": round(verification_score, 2),
        "relationship_score": round(relationship_score, 2),
        "policy_score": round(policy_score, 2),
        "context_score": round(context_score, 2),
        "external_debt": round(total_external_debt, 2),
        "debt_ratio": round(debt_ratio, 2),
        "commitment_ratio": round(commitment_ratio, 2),
        "discrepancy_pct": round(discrepancy_pct, 2),
        "internal_score": client.internal_score,
        "credit_history_months": int(serasim_data.get("credit_history_months") or 0),
        "recent_queries": int(serasim_data.get("recent_queries") or 0),
        "scenario": session.economic_scenario,
        "grade": grade,
        "years_in_business": years_in_business,
    }
    normalized_terms["exposure_amount"] = round(exposure_amount, 2)
    authority_level = determine_authority_level(exposure_amount)
    income_commitment = round((client.income_commitment_ratio or 0.0), 4)
    total_debt = calculate_total_debt(db, client)
    payment_capacity = round(financial_base - (financial_base * income_commitment), 2)
    risk_classification = get_initial_rating(score, collateral_type != "none")
    annual_rate = float(normalized_terms.get("annual_rate") or 0.0)
    term_months = int(normalized_terms.get("term_months") or 0)
    parecer_tecnico = generate_parecer_tecnico(
        db,
        client,
        exposure_amount,
        term_months,
        annual_rate,
        collateral_type,
    )
    return {
        "demand_type": demand_type,
        "product_type": product_type,
        "requested_terms": requested_terms,
        "recommended_terms": normalized_terms,
        "committee_score": committee_score,
        "hard_veto": bool(hard_veto_reasons),
        "reasons": reasons,
        "status": status,
        "metrics_snapshot": metrics_snapshot,
        "authority_level": authority_level,
        "income_commitment": income_commitment,
        "total_debt": total_debt,
        "payment_capacity": payment_capacity,
        "provision_impact": round(exposure_amount * RATING_TABLE[risk_classification]["provision"], 2),
        "risk_classification": risk_classification,
        "parecer_tecnico": parecer_tecnico,
    }


def _execute_case(db: Session, session_id: int, client_id: int, case: CreditCommitteeCase) -> dict[str, Any]:
    session = db.execute(
        select(GameSession)
        .options(joinedload(GameSession.bank).joinedload(Bank.agencies))
        .where(GameSession.id == session_id)
    ).unique().scalar_one()
    client = db.get(Client, client_id)
    if client is None:
        raise ValueError("Client not found")
    terms = case.recommended_terms or {}
    product_type = case.product_type
    product = _resolve_execution_product(db, session.bank_id, terms.get("product_id"), product_type)

    if product_type == "credit_card":
        if product is None:
            raise ValueError("Credit card product not found")
        updated_details = dict(client.demand_details or {})
        updated_details["desired_limit"] = float(terms.get("approved_limit") or updated_details.get("desired_limit") or 0.0)
        updated_details["card_tier"] = terms.get("card_tier") or updated_details.get("card_tier")
        client.demand_details = updated_details
        complete_registration(db, session, client, True, [product.id])
        card_account = client.credit_cards[-1] if client.credit_cards else None
        db.flush()
        return {
            "execution_type": "credit_card",
            "product_id": product.id,
            "product_name": product.name,
            "approved_limit": terms.get("approved_limit"),
            "annual_fee": terms.get("annual_fee"),
            "card_id": None if card_account is None else card_account.id,
        }

    _ensure_credit_relationship(db, session, client, create_checking=True)

    if product_type == "personal_loan":
        if product is None:
            raise ValueError("Loan product not found")
        result = process_client_service(
            db=db,
            session_id=session.id,
            client_id=client.id,
            action={
                "type": "approve_loan",
                "product_id": product.id,
                "amount": float(terms.get("amount") or 0.0),
                "term_months": int(terms.get("term_months") or 0),
                "rate": float(terms.get("annual_rate") or 0.0),
                "collateral_type": str(terms.get("collateral_type") or "none"),
                "collateral_value": float(terms.get("collateral_value") or 0.0),
                "collateral_description": str(terms.get("collateral_description") or ""),
                "skip_evaluation": True,
            },
        )
        return {"execution_type": "loan", **result}

    if product_type == "mortgage":
        if product is None:
            raise ValueError("Mortgage product not found")
        result = process_client_service(
            db=db,
            session_id=session.id,
            client_id=client.id,
            action={
                "type": "approve_mortgage",
                "product_id": product.id,
                "property_value": float(terms.get("property_value") or 0.0),
                "down_payment": float(terms.get("down_payment") or 0.0),
                "term_months": int(terms.get("term_months") or 0),
                "rate": float(terms.get("annual_rate") or 0.0),
                "amortization_type": str(terms.get("amortization_type") or "SAC"),
                "defense_override": True,
            },
        )
        return {"execution_type": "mortgage", **result}

    if product_type == "working_capital":
        if product is None:
            raise ValueError("Working capital product not found")
        result = process_client_service(
            db=db,
            session_id=session.id,
            client_id=client.id,
            action={
                "type": "approve_working_capital",
                "product_id": product.id,
                "amount": float(terms.get("amount") or 0.0),
                "term_months": int(terms.get("term_months") or 0),
                "rate": float(terms.get("annual_rate") or 0.0),
                "collateral_type": str(terms.get("collateral_type") or "none"),
                "collateral_value": float(terms.get("collateral_value") or 0.0),
                "collateral_description": str(terms.get("collateral_description") or ""),
                "defense_override": True,
            },
        )
        return {"execution_type": "working_capital", **result}

    raise ValueError("Unsupported committee product type")


def _build_requested_terms(
    client: Client,
    payload: dict[str, Any],
    product_type: str,
    financial_base: float,
    product: Product | None,
) -> dict[str, Any]:
    details = client.demand_details or {}
    if product_type == "credit_card":
        desired_limit = float(payload.get("desired_limit") or details.get("desired_limit") or max(500.0, financial_base * 0.7))
        card_tier = str(payload.get("card_tier") or details.get("card_tier") or "classic")
        return {
            "product_id": None if product is None else product.id,
            "amount": round(desired_limit, 2),
            "desired_limit": round(desired_limit, 2),
            "card_tier": card_tier,
            "annual_fee": float(payload.get("annual_fee") or 0.0),
            "is_valid": desired_limit > 0,
        }

    if product_type == "mortgage":
        property_value = float(payload.get("property_value") or details.get("property_value") or 0.0)
        down_payment = float(payload.get("down_payment") or details.get("down_payment") or 0.0)
        term_months = int(payload.get("term_months") or details.get("term_months") or 240)
        annual_rate = float(payload.get("interest_rate") or 0.0)
        return {
            "product_id": None if product is None else product.id,
            "property_value": round(property_value, 2),
            "down_payment": round(down_payment, 2),
            "loan_amount": round(max(property_value - down_payment, 0.0), 2),
            "term_months": term_months,
            "annual_rate": annual_rate,
            "amortization_type": str(payload.get("amortization_type") or details.get("amortization_type") or "SAC"),
            "is_valid": property_value > 0 and term_months > 0,
        }

    amount = float(payload.get("amount") or details.get("amount") or details.get("desired_limit") or 0.0)
    term_months = int(payload.get("term_months") or details.get("term_months") or details.get("term") or 24)
    if product_type == "working_capital":
        annual_rate = float(payload.get("interest_rate") or 0.0)
        return {
            "product_id": None if product is None else product.id,
            "amount": round(amount, 2),
            "term_months": term_months,
            "annual_rate": annual_rate,
            "collateral_type": str(payload.get("collateral_type") or details.get("collateral_type") or "none"),
            "collateral_value": float(payload.get("collateral_value") or details.get("collateral_value") or 0.0),
            "collateral_description": str(payload.get("collateral_description") or details.get("collateral_description") or ""),
            "is_valid": amount > 0 and term_months > 0,
        }

    monthly_rate = float(payload.get("interest_rate") or 0.0)
    return {
        "product_id": None if product is None else product.id,
        "amount": round(amount, 2),
        "term_months": term_months,
        "monthly_rate": monthly_rate,
        "collateral_type": str(payload.get("collateral_type") or details.get("collateral_type") or "none"),
        "collateral_value": float(payload.get("collateral_value") or details.get("collateral_value") or 0.0),
        "collateral_description": str(payload.get("collateral_description") or details.get("collateral_description") or ""),
        "is_valid": amount > 0 and term_months > 0,
    }


def _normalize_terms(
    requested_terms: dict[str, Any],
    product_type: str,
    score: float,
    grade: str,
    financial_base: float,
    current_commitment: float,
    serasim_data: dict[str, Any],
    product: Product | None,
) -> dict[str, Any]:
    terms = dict(requested_terms)
    score_factor = max(0.35, min(1.0, score / 1000.0))
    credit_history_months = int(serasim_data.get("credit_history_months") or 0)
    history_bonus = min(0.08, credit_history_months / 1200.0)
    grade_caps = {"A": 1.0, "B": 0.92, "C": 0.82, "D": 0.68, "E": 0.55}
    cap_factor = grade_caps.get(grade.upper(), 0.7) + history_bonus
    collateral_type = str(terms.get("collateral_type") or "none")
    collateral_value = float(terms.get("collateral_value") or 0.0)
    collateral_check = validate_collateral(collateral_type, collateral_value, float(terms.get("amount") or terms.get("loan_amount") or 0.0))

    if product_type == "credit_card":
        requested_limit = float(terms.get("desired_limit") or terms.get("amount") or 0.0)
        approved_limit = min(requested_limit, max(300.0, financial_base * (0.7 + (score_factor * 0.2)) * cap_factor))
        approved_limit = round(max(300.0, approved_limit), 2)
        base_annual_fee = {"classic": 120.0, "gold": 280.0, "platinum": 480.0}.get(str(terms.get("card_tier") or "classic"), 120.0)
        annual_fee = round(base_annual_fee * (1.0 + (1.0 - score_factor) * 0.45), 2)
        terms["approved_limit"] = approved_limit
        terms["annual_fee"] = annual_fee
        terms["exposure_amount"] = approved_limit
        return terms

    if product_type == "mortgage":
        loan_amount = float(terms.get("loan_amount") or 0.0)
        property_value = float(terms.get("property_value") or 0.0)
        down_payment = float(terms.get("down_payment") or 0.0)
        max_ratio = 0.72 if score_factor >= 0.75 else 0.64 if score_factor >= 0.55 else 0.56
        max_amount = round(property_value * max_ratio, 2)
        approved_amount = round(min(loan_amount, max_amount), 2)
        if approved_amount < loan_amount:
            down_payment = round(property_value - approved_amount, 2)
        annual_rate = float(terms.get("annual_rate") or max((product.interest_rate if product else 14.0), 12.0))
        annual_rate = round(max(annual_rate, 11.5 + (1.0 - score_factor) * 4.5), 2)
        term_months = int(max(60, min(int(terms.get("term_months") or 240), 360)))
        monthly_payment = _calculate_installment(approved_amount, annual_rate / 12.0, term_months)
        max_payment = max(financial_base * 0.30 - current_commitment, 0.0)
        if monthly_payment > max_payment > 0:
            approved_amount = round(_max_principal_for_installment(max_payment, annual_rate / 12.0, term_months), 2)
            down_payment = round(property_value - approved_amount, 2)
            monthly_payment = _calculate_installment(approved_amount, annual_rate / 12.0, term_months)
        terms.update({
            "loan_amount": approved_amount,
            "amount": approved_amount,
            "down_payment": max(0.0, down_payment),
            "annual_rate": annual_rate,
            "term_months": term_months,
            "monthly_payment": round(monthly_payment, 2),
            "exposure_amount": approved_amount,
        })
        return terms

    amount = float(terms.get("amount") or 0.0)
    term_months = int(terms.get("term_months") or 24)
    if product_type == "working_capital":
        max_amount = round(min(amount, financial_base * (0.85 + score_factor * 0.55) * cap_factor), 2)
        annual_rate = float(terms.get("annual_rate") or max((product.interest_rate if product else 22.0), 18.0))
        if collateral_type != "none" and bool(collateral_check["valid"]):
            annual_rate = max(0.1, annual_rate - float(collateral_check["rate_discount"]))
        annual_rate = round(max(annual_rate, 18.0 + (1.0 - score_factor) * 10.0), 2)
        term_months = max(6, min(term_months, 36))
        monthly_payment = _calculate_installment(max_amount, annual_rate / 12.0, term_months)
        max_payment = max(financial_base * 0.35 - current_commitment, 0.0)
        if monthly_payment > max_payment > 0:
            max_amount = round(_max_principal_for_installment(max_payment, annual_rate / 12.0, term_months), 2)
            monthly_payment = _calculate_installment(max_amount, annual_rate / 12.0, term_months)
        terms.update({
            "amount": max_amount,
            "annual_rate": annual_rate,
            "term_months": term_months,
            "monthly_payment": round(monthly_payment, 2),
            "exposure_amount": max_amount,
        })
        return terms

    max_amount = round(min(amount, financial_base * (6.5 + score_factor * 5.5) * cap_factor), 2)
    monthly_rate = float(terms.get("monthly_rate") or max(((product.interest_rate if product else 24.0) / 12.0), 1.2))
    if collateral_type != "none" and bool(collateral_check["valid"]):
        monthly_rate = max(0.1, monthly_rate - (float(collateral_check["rate_discount"]) / 12.0))
    monthly_rate = round(max(monthly_rate, 1.25 + (1.0 - score_factor) * 1.8), 2)
    term_months = max(6, min(term_months, 60))
    monthly_payment = _calculate_installment(max_amount, monthly_rate, term_months)
    max_payment = max(financial_base * 0.35 - current_commitment, 0.0)
    if monthly_payment > max_payment > 0:
        max_amount = round(_max_principal_for_installment(max_payment, monthly_rate, term_months), 2)
        monthly_payment = _calculate_installment(max_amount, monthly_rate, term_months)
    terms.update({
        "amount": max_amount,
        "monthly_rate": monthly_rate,
        "annual_rate": round(monthly_rate * 12.0, 2),
        "term_months": term_months,
        "monthly_payment": round(monthly_payment, 2),
        "exposure_amount": max_amount,
    })
    return terms


def _build_reasons(
    client: Client,
    product_type: str,
    score: float,
    grade: str,
    commitment_ratio: float,
    debt_ratio: float,
    discrepancy_pct: float,
    years_in_business: int,
    hard_veto_reasons: list[str],
) -> list[str]:
    reasons: list[str] = []
    reasons.append(f"Comite consolidou score {int(score)} e faixa {grade.upper()}")
    reasons.append(f"Comprometimento projetado de {commitment_ratio:.1f}% sobre a base financeira")
    reasons.append(f"Endividamento externo estimado em {debt_ratio:.1f}%")
    if discrepancy_pct > 0:
        reasons.append(f"Divergencia de comprovacao identificada em {discrepancy_pct:.1f}%")
    if is_pj(client):
        sector = (client.business_context or {}).get("sector") or "setor nao informado"
        reasons.append(f"PJ em {sector} com {years_in_business} ano(s) de operacao")
    else:
        reasons.append(f"PF com perfil de risco {client.risk_profile} e score interno {client.internal_score}")
    if product_type == "credit_card":
        reasons.append("Politica do comite avaliou limite e anuidade de acordo com a exposicao")
    if hard_veto_reasons:
        reasons.extend(hard_veto_reasons)
    return reasons


def _policy_fit_score(policy: BankPolicy | None, product_type: str, score: float, financial_base: float, grade: str) -> float:
    if policy is None:
        return 70.0
    min_score_map = {
        "credit_card": policy.min_score_credit_card,
        "personal_loan": policy.min_score_personal_loan,
        "mortgage": policy.min_score_mortgage,
        "working_capital": policy.min_score_working_capital,
    }
    min_income_map = {
        "credit_card": policy.min_income_credit_card,
        "personal_loan": policy.min_income_personal_loan,
        "mortgage": policy.min_income_mortgage,
        "working_capital": policy.min_income_working_capital,
    }
    required_score = float(min_score_map.get(product_type, 0) or 0.0)
    required_income = float(min_income_map.get(product_type, 0) or 0.0)
    score_gap = max(0.0, required_score - score)
    income_gap = max(0.0, required_income - financial_base) / max(required_income or 1.0, 1.0) * 100.0
    grade_penalty = {"A": 0.0, "B": 5.0, "C": 12.0, "D": 22.0, "E": 35.0}.get(grade.upper(), 18.0)
    return _clamp(100.0 - (score_gap * 0.25) - income_gap - grade_penalty)


def _relationship_score(client: Client, overdue_or_defaulted_internal: list[Loan], active_loans: list[Loan]) -> float:
    if overdue_or_defaulted_internal:
        return 5.0
    score = 55.0
    if client.is_bank_client:
        score += 12.0
    score += min(18.0, client.internal_score * 0.25)
    score += min(10.0, len(active_loans) * 2.0)
    return _clamp(score)


def _context_score(client: Client, product_type: str) -> float:
    if is_pj(client):
        business_context = client.business_context or {}
        size = str(client.company_size or "")
        sector_bonus = 8.0 if business_context.get("sector") in {"tecnologia", "servicos", "logistica"} else 4.0
        years_bonus = min(14.0, float(business_context.get("years_in_business") or 0) * 1.6)
        return _clamp(58.0 + COMPANY_SIZE_FACTORS.get(size, 4.0) + sector_bonus + years_bonus)
    personality_bonus = {
        "fiel": 12.0,
        "receptivo": 8.0,
        "cauteloso": 6.0,
        "desconfiado": 2.0,
        "impaciente": 0.0,
    }.get(str(client.personality or ""), 4.0)
    product_bonus = 8.0 if product_type == "personal_loan" else 5.0
    return _clamp(58.0 + personality_bonus + product_bonus)


def _resolve_product_type(demand_type: str, product: Product | None, payload: dict[str, Any]) -> str:
    if product is not None:
        if product.product_type in {"personal_loan", "payroll_loan"}:
            return "personal_loan"
        return product.product_type
    if demand_type == "buy_card":
        return "credit_card"
    if demand_type == "request_mortgage":
        return "mortgage"
    if demand_type == "request_working_capital":
        return "working_capital"
    return "personal_loan"


def _get_product(db: Session, bank_id: int, product_id: Any) -> Product | None:
    if product_id is None:
        return None
    try:
        pid = int(product_id)
    except (TypeError, ValueError):
        return None
    return db.scalar(select(Product).where(Product.id == pid, Product.bank_id == bank_id, Product.is_active.is_(True)))


def _resolve_execution_product(db: Session, bank_id: int, product_id: Any, product_type: str) -> Product | None:
    product = _get_product(db, bank_id, product_id)
    if product is not None:
        return product
    if product_type == "personal_loan":
        return db.scalar(
            select(Product)
            .where(
                Product.bank_id == bank_id,
                Product.is_active.is_(True),
                Product.product_type.in_(["personal_loan", "payroll_loan"]),
            )
            .order_by(Product.product_type.asc(), Product.interest_rate.asc())
        )
    return db.scalar(
        select(Product).where(
            Product.bank_id == bank_id,
            Product.is_active.is_(True),
            Product.product_type == product_type,
        )
    )


def _ensure_credit_relationship(db: Session, session: GameSession, client: Client, *, create_checking: bool) -> None:
    if not client.is_bank_client:
        client.is_bank_client = True
        client.bank_id = session.bank_id
        client.relationship_start = _now()
    if create_checking and session.bank.agencies:
        existing_account = db.scalar(select(Account).where(Account.client_id == client.id))
        if existing_account is None:
            agency = session.bank.agencies[0]
            db.add(
                Account(
                    client_id=client.id,
                    agency_id=agency.id,
                    account_type="checking",
                    account_number=generate_account_number(db, agency.id),
                    balance=0.0,
                )
            )
    db.flush()


def _mark_client_as_closed(db: Session, session: GameSession, client: Client) -> None:
    client.status = "served"
    client.served_at = _now()
    db.flush()


def _serialize_case(case: CreditCommitteeCase) -> dict[str, Any]:
    client_name = case.client.name if case.client is not None else ""
    return {
        "case_id": case.id,
        "client_id": case.client_id,
        "client_name": client_name,
        "status": case.status,
        "product_type": case.product_type,
        "committee_score": case.committee_score,
        "requested_terms": case.requested_terms or {},
        "recommended_terms": case.recommended_terms or {},
        "reasons": case.reasons or [],
        "resolved_day": case.resolved_day,
        "execution_result": case.execution_result,
        "committee_meta": _build_committee_meta(status=case.status, queue_position=None),
    }


def _next_queue_position(db: Session, session_id: int) -> int:
    pending_count = len(
        db.scalars(
            select(CreditCommitteeCase.id).where(
                CreditCommitteeCase.session_id == session_id,
                CreditCommitteeCase.status == "pending_analysis",
            )
        ).all()
    )
    return pending_count + 1


def _build_committee_meta(status: str, queue_position: int | None) -> dict[str, Any]:
    if status == "approved_immediate":
        return {
            "route_label": "Aprovacao imediata",
            "sla_label": "Concluir na mesma tratativa",
            "queue_position": None,
            "status_stamp": "Parecer emitido em alcada automatica",
        }
    if status == "pending_analysis":
        return {
            "route_label": "Fila de comite",
            "sla_label": "Fechamento do dia",
            "queue_position": queue_position,
            "status_stamp": "Caso registrado para pauta de fechamento",
        }
    return {
        "route_label": "Triagem imediata",
        "sla_label": "Encerramento na mesma tratativa",
        "queue_position": None,
        "status_stamp": "Reprovado na triagem inicial do comite",
    }


def _calculate_installment(principal: float, monthly_rate_pct: float, term_months: int) -> float:
    if principal <= 0 or term_months <= 0:
        return 0.0
    monthly_rate = monthly_rate_pct / 100.0
    if monthly_rate <= 0:
        return round(principal / term_months, 2)
    factor = (monthly_rate * (1 + monthly_rate) ** term_months) / (((1 + monthly_rate) ** term_months) - 1)
    return round(principal * factor, 2)


def _max_principal_for_installment(max_installment: float, monthly_rate_pct: float, term_months: int) -> float:
    if max_installment <= 0 or term_months <= 0:
        return 0.0
    monthly_rate = monthly_rate_pct / 100.0
    if monthly_rate <= 0:
        return max_installment * term_months
    factor = (monthly_rate * (1 + monthly_rate) ** term_months) / (((1 + monthly_rate) ** term_months) - 1)
    return max_installment / factor


def _clamp(value: float, minimum: float = 0.0, maximum: float = 100.0) -> float:
    return max(minimum, min(maximum, value))


def _grade_from_score(score: float) -> str:
    if score >= 800:
        return "A"
    if score >= 650:
        return "B"
    if score >= 500:
        return "C"
    if score >= 350:
        return "D"
    return "E"


def _now() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)
