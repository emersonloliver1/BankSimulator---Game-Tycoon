from __future__ import annotations

import random

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.simulation_shared import _calculate_monthly_payment
from app.models.bank import Bank
from app.models.loan import CreditCardAccount, CreditCardInvoice, Loan, LoanPayment
from app.models.policy import BankPolicy
from app.models.renegotiation import RenegotiationCase
from app.schemas.renegotiation import (
    RenegotiationHistoryRead,
    RenegotiationPreviewRead,
    RenegotiationSubmitRequest,
    RenegotiationSubmitResponse,
    RenegotiationTermOffer,
)


def _clamp(value: float, minimum: float, maximum: float) -> float:
    return max(minimum, min(maximum, value))


def _get_policy(db: Session, bank_id: int) -> BankPolicy:
    policy = db.scalar(select(BankPolicy).where(BankPolicy.bank_id == bank_id))
    return policy or BankPolicy(bank_id=bank_id)


def _serialize_case(case: RenegotiationCase | None) -> RenegotiationHistoryRead | None:
    if case is None:
        return None
    return RenegotiationHistoryRead.model_validate(case)


def _get_last_case(db: Session, target_type: str, target_id: int) -> RenegotiationCase | None:
    return db.scalar(
        select(RenegotiationCase)
        .where(RenegotiationCase.target_type == target_type, RenegotiationCase.target_id == target_id)
        .order_by(RenegotiationCase.created_at.desc(), RenegotiationCase.id.desc())
    )


def _build_loan_offers(loan: Loan, policy: BankPolicy, current_day: int) -> tuple[float, float, dict, list[RenegotiationTermOffer]]:
    remaining_balance = loan.remaining_balance or max(0.0, loan.monthly_payment * max(0, loan.term_months - loan.payments_made))
    late_fees = round(
        sum(payment.late_interest_accrued for payment in loan.payments if payment.status in {"pending", "missed"} and payment.due_day <= current_day),
        2,
    )
    debt_amount = round(remaining_balance + late_fees, 2)
    remaining_installments = max(
        1,
        len([payment for payment in loan.payments if payment.status in {"pending", "missed"}]),
    )
    max_extension = max(6, policy.renegotiation_max_extension_months)
    max_rate_discount = max(0.0, policy.renegotiation_max_rate_discount_pct)
    max_fee_discount = max(0.0, policy.renegotiation_max_late_fee_discount_pct)
    limits = {
        "min_term_months": remaining_installments,
        "max_term_months": remaining_installments + max_extension,
        "min_interest_rate": round(max(0.0, loan.interest_rate * (1 - (max_rate_discount / 100))), 2),
        "max_interest_rate": round(loan.interest_rate, 2),
        "max_late_fee_discount_pct": round(max_fee_discount, 2),
    }
    package_specs = [
        ("conservadora", "Curto Prazo", min(remaining_installments + 3, limits["max_term_months"]), min(8.0, max_rate_discount * 0.5), min(10.0, max_fee_discount)),
        ("equilibrada", "Equilibrada", min(remaining_installments + max(6, max_extension // 2), limits["max_term_months"]), min(12.0, max_rate_discount * 0.75), min(20.0, max_fee_discount)),
        ("recuperacao", "Alivio Maximo", limits["max_term_months"], max_rate_discount, max_fee_discount),
    ]
    offers: list[RenegotiationTermOffer] = []
    for key, label, term_months, rate_discount, fee_discount in package_specs:
        discounted_fees = late_fees * (1 - (fee_discount / 100))
        financed_amount = round(remaining_balance + discounted_fees, 2)
        interest_rate = round(max(0.0, loan.interest_rate * (1 - (rate_discount / 100))), 2)
        monthly_payment = _calculate_monthly_payment(financed_amount, interest_rate, term_months)
        relief = 0.0 if loan.monthly_payment <= 0 else round(max(0.0, (1 - (monthly_payment / loan.monthly_payment)) * 100), 2)
        offers.append(
            RenegotiationTermOffer(
                key=key,
                label=label,
                monthly_payment=monthly_payment,
                term_months=term_months,
                interest_rate=interest_rate,
                late_fee_discount_pct=round(fee_discount, 2),
                projected_recovery=round(monthly_payment * term_months, 2),
                payment_relief_pct=relief,
            )
        )
    return debt_amount, loan.monthly_payment, limits, offers


def preview_loan_renegotiation(db: Session, loan: Loan, current_day: int) -> RenegotiationPreviewRead:
    reasons: list[str] = []
    if loan.status not in {"active", "overdue"}:
        reasons.append("Emprestimo fora do fluxo de renegociacao")
    if loan.missed_payments <= 0:
        reasons.append("Emprestimo sem parcelas em atraso")

    policy = _get_policy(db, loan.agency.bank_id)
    debt_amount, current_payment, limits, offers = _build_loan_offers(loan, policy, current_day)
    eligible = not reasons and debt_amount > 0
    return RenegotiationPreviewRead(
        eligible=eligible,
        target_type="loan",
        target_id=loan.id,
        debt_amount=debt_amount,
        current_payment=current_payment,
        payment_label="Parcela atual",
        reasons=reasons,
        limits=limits,
        recommended_offer_key="equilibrada" if eligible else None,
        offers=offers if eligible else [],
        last_case=_serialize_case(_get_last_case(db, "loan", loan.id)),
    )


def _build_card_offers(card: CreditCardAccount, policy: BankPolicy) -> tuple[float, float, dict, list[RenegotiationTermOffer]]:
    overdue_invoices = [invoice for invoice in card.invoices if invoice.status == "overdue"]
    debt_amount = round(sum((invoice.amount - invoice.paid_amount) + invoice.late_interest_accrued for invoice in overdue_invoices), 2)
    current_payment = round(sum(invoice.amount for invoice in overdue_invoices), 2)
    max_installments = max(3, policy.renegotiation_card_max_installments)
    max_fee_discount = max(0.0, policy.renegotiation_max_late_fee_discount_pct)
    max_rate_discount = max(0.0, policy.renegotiation_max_rate_discount_pct)
    limits = {
        "min_term_months": 3,
        "max_term_months": max_installments,
        "min_interest_rate": round(max(0.0, card.product.interest_rate * (1 - (max_rate_discount / 100))), 2),
        "max_interest_rate": round(card.product.interest_rate, 2),
        "max_late_fee_discount_pct": round(max_fee_discount, 2),
    }
    package_specs = [
        ("conservadora", "3x Direta", 3, min(6.0, max_rate_discount * 0.5), min(10.0, max_fee_discount)),
        ("equilibrada", "6x Balanceada", min(6, max_installments), min(10.0, max_rate_discount * 0.75), min(20.0, max_fee_discount)),
        ("recuperacao", "Parcelamento Maximo", max_installments, max_rate_discount, max_fee_discount),
    ]
    offers: list[RenegotiationTermOffer] = []
    principal = round(sum(invoice.amount - invoice.paid_amount for invoice in overdue_invoices), 2)
    fees = round(sum(invoice.late_interest_accrued for invoice in overdue_invoices), 2)
    base_rate = max(0.1, card.product.interest_rate * 12)
    for key, label, term_months, rate_discount, fee_discount in package_specs:
        discounted_fees = fees * (1 - (fee_discount / 100))
        financed_amount = round(principal + discounted_fees, 2)
        interest_rate = round(max(0.0, base_rate * (1 - (rate_discount / 100))), 2)
        monthly_payment = _calculate_monthly_payment(financed_amount, interest_rate, term_months)
        relief = 0.0 if current_payment <= 0 else round(max(0.0, (1 - (monthly_payment / current_payment)) * 100), 2)
        offers.append(
            RenegotiationTermOffer(
                key=key,
                label=label,
                monthly_payment=monthly_payment,
                term_months=term_months,
                interest_rate=interest_rate,
                late_fee_discount_pct=round(fee_discount, 2),
                projected_recovery=round(monthly_payment * term_months, 2),
                payment_relief_pct=relief,
            )
        )
    return debt_amount, current_payment, limits, offers


def preview_card_renegotiation(db: Session, card: CreditCardAccount) -> RenegotiationPreviewRead:
    reasons: list[str] = []
    overdue_invoices = [invoice for invoice in card.invoices if invoice.status == "overdue"]
    if card.status not in {"overdue", "blocked"}:
        reasons.append("Cartao fora do fluxo de renegociacao")
    if not overdue_invoices:
        reasons.append("Cartao sem faturas vencidas")

    policy = _get_policy(db, card.agency.bank_id)
    debt_amount, current_payment, limits, offers = _build_card_offers(card, policy)
    eligible = not reasons and debt_amount > 0
    return RenegotiationPreviewRead(
        eligible=eligible,
        target_type="card",
        target_id=card.id,
        debt_amount=debt_amount,
        current_payment=current_payment,
        payment_label="Pressao de fatura",
        reasons=reasons,
        limits=limits,
        recommended_offer_key="equilibrada" if eligible else None,
        offers=offers if eligible else [],
        last_case=_serialize_case(_get_last_case(db, "card", card.id)),
    )


def _pick_offer(preview: RenegotiationPreviewRead, payload: RenegotiationSubmitRequest) -> RenegotiationTermOffer:
    if not preview.eligible:
        raise ValueError("; ".join(preview.reasons) or "Renegociacao indisponivel")
    if payload.offer_key:
        offer = next((item for item in preview.offers if item.key == payload.offer_key), None)
        if offer is None:
            raise ValueError("Pacote de renegociacao invalido")
        return offer

    limits = preview.limits
    term_months = payload.term_months or limits["max_term_months"]
    interest_rate = payload.interest_rate if payload.interest_rate is not None else limits["max_interest_rate"]
    fee_discount = payload.late_fee_discount_pct or 0.0
    if term_months < limits["min_term_months"] or term_months > limits["max_term_months"]:
        raise ValueError("Prazo fora dos limites da politica")
    if interest_rate < limits["min_interest_rate"] or interest_rate > limits["max_interest_rate"]:
        raise ValueError("Taxa fora dos limites da politica")
    if fee_discount < 0 or fee_discount > limits["max_late_fee_discount_pct"]:
        raise ValueError("Desconto de encargos fora dos limites da politica")

    late_fees = round(preview.debt_amount - max(0.0, preview.debt_amount - (preview.current_payment * max(1, preview.limits.get("min_term_months", 1)))), 2)
    financed_amount = max(1.0, round(preview.debt_amount - (late_fees * (fee_discount / 100)), 2))
    monthly_payment = _calculate_monthly_payment(financed_amount, interest_rate, term_months)
    relief = 0.0 if preview.current_payment <= 0 else round(max(0.0, (1 - (monthly_payment / preview.current_payment)) * 100), 2)
    return RenegotiationTermOffer(
        key="manual",
        label="Manual",
        monthly_payment=monthly_payment,
        term_months=term_months,
        interest_rate=round(interest_rate, 2),
        late_fee_discount_pct=round(fee_discount, 2),
        projected_recovery=round(monthly_payment * term_months, 2),
        payment_relief_pct=relief,
    )


def _reaction(client_satisfaction: int, internal_score: int, payment_relief_pct: float, delinquency_weight: float) -> tuple[float, bool, str]:
    chance = 0.25
    chance += client_satisfaction / 180
    chance += internal_score / 400
    chance += payment_relief_pct / 120
    chance -= delinquency_weight
    chance = round(_clamp(chance, 0.05, 0.95), 2)
    accepted = random.random() <= chance
    reason = "Cliente aceitou a reducao de pressao financeira" if accepted else "Cliente recusou e prefere aguardar outra condicao"
    return chance, accepted, reason


def submit_loan_renegotiation(
    db: Session,
    loan: Loan,
    bank: Bank,
    current_day: int,
    week_number: int,
    payload: RenegotiationSubmitRequest,
    *,
    origin: str = "backoffice",
    force_accept: bool = False,
) -> RenegotiationSubmitResponse:
    preview = preview_loan_renegotiation(db, loan, current_day)
    offer = _pick_offer(preview, payload)
    chance, accepted, reason = _reaction(loan.client.satisfaction or 50, loan.client.internal_score or 50, offer.payment_relief_pct, loan.missed_payments * 0.04)
    if force_accept:
        accepted = True
        reason = "Renegociacao aplicada pelo fluxo legado"

    case = RenegotiationCase(
        bank_id=bank.id,
        client_id=loan.client_id,
        target_type="loan",
        target_id=loan.id,
        status="accepted" if accepted else "rejected",
        origin=origin,
        created_day=current_day,
        week_number=week_number,
        debt_amount=preview.debt_amount,
        projected_recovery=offer.projected_recovery,
        snapshot={
            "loan_id": loan.id,
            "status": loan.status,
            "remaining_balance": loan.remaining_balance,
            "missed_payments": loan.missed_payments,
        },
        offered_terms=offer.model_dump(),
        outcome={"reaction_chance": chance, "reason": reason},
    )
    db.add(case)

    if not accepted:
        db.flush()
        return RenegotiationSubmitResponse(
            success=True,
            accepted=False,
            message="Cliente recusou a renegociacao",
            reaction_chance=chance,
            reaction_reason=reason,
            case=RenegotiationHistoryRead.model_validate(case),
            applied_terms=None,
        )

    for payment in loan.payments:
        if payment.status in {"pending", "missed"}:
            payment.status = "restructured"

    next_installment = loan.payments_made + 1
    for offset in range(offer.term_months):
        db.add(
            LoanPayment(
                loan_id=loan.id,
                installment_number=next_installment + offset,
                amount=offer.monthly_payment,
                status="pending",
                due_day=current_day + offset + 1,
            )
        )

    loan.term_months = loan.payments_made + offer.term_months
    loan.monthly_payment = offer.monthly_payment
    loan.interest_rate = offer.interest_rate
    loan.missed_payments = 0
    loan.remaining_balance = preview.debt_amount
    loan.status = "active"
    bank.capital = round(bank.capital - 40.0, 2)
    db.flush()
    return RenegotiationSubmitResponse(
        success=True,
        accepted=True,
        message="Renegociacao de emprestimo aplicada",
        reaction_chance=chance,
        reaction_reason=reason,
        case=RenegotiationHistoryRead.model_validate(case),
        applied_terms=offer.model_dump(),
    )


def submit_card_renegotiation(
    db: Session,
    card: CreditCardAccount,
    bank: Bank,
    current_day: int,
    week_number: int,
    payload: RenegotiationSubmitRequest,
    *,
    origin: str = "backoffice",
    force_accept: bool = False,
) -> RenegotiationSubmitResponse:
    preview = preview_card_renegotiation(db, card)
    offer = _pick_offer(preview, payload)
    overdue_cycles = max((invoice.missed_cycles for invoice in card.invoices if invoice.status == "overdue"), default=1)
    chance, accepted, reason = _reaction(card.client.satisfaction or 50, card.client.internal_score or 50, offer.payment_relief_pct, overdue_cycles * 0.05)
    if force_accept:
        accepted = True
        reason = "Renegociacao aplicada pelo fluxo legado"

    case = RenegotiationCase(
        bank_id=bank.id,
        client_id=card.client_id,
        target_type="card",
        target_id=card.id,
        status="accepted" if accepted else "rejected",
        origin=origin,
        created_day=current_day,
        week_number=week_number,
        debt_amount=preview.debt_amount,
        projected_recovery=offer.projected_recovery,
        snapshot={
            "card_id": card.id,
            "status": card.status,
            "used_amount": card.used_amount,
            "overdue_amount": preview.debt_amount,
        },
        offered_terms=offer.model_dump(),
        outcome={"reaction_chance": chance, "reason": reason},
    )
    db.add(case)

    if not accepted:
        db.flush()
        return RenegotiationSubmitResponse(
            success=True,
            accepted=False,
            message="Cliente recusou a renegociacao do cartao",
            reaction_chance=chance,
            reaction_reason=reason,
            case=RenegotiationHistoryRead.model_validate(case),
            applied_terms=None,
        )

    for invoice in card.invoices:
        if invoice.status == "overdue":
            invoice.status = "restructured"

    installment_amount = offer.monthly_payment
    for offset in range(offer.term_months):
        db.add(
            CreditCardInvoice(
                card_id=card.id,
                cycle_day=current_day,
                due_day=current_day + offset + 1,
                amount=installment_amount,
                paid_amount=0.0,
                status="pending",
                missed_cycles=0,
            )
        )

    card.status = "active"
    card.used_amount = round(max(card.used_amount, preview.debt_amount), 2)
    bank.capital = round(bank.capital - 35.0, 2)
    db.flush()
    return RenegotiationSubmitResponse(
        success=True,
        accepted=True,
        message="Renegociacao de cartao aplicada",
        reaction_chance=chance,
        reaction_reason=reason,
        case=RenegotiationHistoryRead.model_validate(case),
        applied_terms=offer.model_dump(),
    )
