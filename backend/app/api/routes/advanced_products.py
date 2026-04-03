"""API routes for advanced financial products: Mortgage, Working Capital, Pension."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.engine.client_profile import get_client_financial_base, get_financial_label, is_pj
from app.engine.advanced_products import (
    approve_mortgage,
    create_pension_fund,
    evaluate_mortgage,
    evaluate_working_capital,
)
from app.engine.goals import update_goal_progress
from app.engine.loan_payments import create_payment_schedule
from app.engine.simulation import _calculate_monthly_payment, _get_active_agency, approve_loan
from app.engine.treasury import TreasuryLiquidityError
from app.models.client import Account, Client
from app.models.game import GameSession
from app.models.loan import Loan, PensionFund, Product
from app.schemas.market import (
    MortgageApproveRequest,
    MortgageEvaluateRequest,
    MortgageEvaluateResponse,
    PensionCreateRequest,
    PensionFundRead,
    PensionListResponse,
    WorkingCapitalEvaluateRequest,
    WorkingCapitalEvaluateResponse,
)

router = APIRouter(prefix="/game", tags=["advanced_products"])


def _get_session(db: Session, session_id: int) -> GameSession:
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


# --- Mortgage ---

@router.post("/{session_id}/mortgage/evaluate")
def mortgage_evaluate(
    session_id: int,
    req: MortgageEvaluateRequest,
    db: Session = Depends(get_db),
) -> MortgageEvaluateResponse:
    session = _get_session(db, session_id)
    client = db.get(Client, req.client_id)
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")

    score = client.serasim_score or client.credit_score
    result = evaluate_mortgage(
        db=db,
        client_income=client.income,
        client_score=score,
        property_value=req.property_value,
        down_payment=req.down_payment,
        term_months=req.term_months,
        selic_rate=session.selic_rate,
        bank_id=session.bank_id,
        financial_label=get_financial_label(client),
    )
    return MortgageEvaluateResponse(**result)


@router.post("/{session_id}/mortgage/approve")
def mortgage_approve(
    session_id: int,
    req: MortgageApproveRequest,
    db: Session = Depends(get_db),
) -> dict:
    session = _get_session(db, session_id)
    agency = _get_active_agency(session)
    product = db.get(Product, req.product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    if product.product_type != "mortgage":
        raise HTTPException(status_code=400, detail="Product is not a mortgage product")

    result = approve_mortgage(
        db=db,
        client_id=req.client_id,
        product_id=req.product_id,
        property_value=req.property_value,
        down_payment=req.down_payment,
        rate=req.rate,
        term_months=req.term_months,
        amortization_type=req.amortization_type,
        agency_id=agency.id,
        bank=session.bank,
    )

    # Create payment schedule
    loan = db.get(Loan, result["loan_id"])
    if loan:
        create_payment_schedule(db, loan, session.current_day)

    update_goal_progress(db, session_id, "loans_approved", 1)
    session.bank.capital = round(session.bank.capital + (product.commission or 0.0), 2)
    update_goal_progress(db, session_id, "revenue", result["appraisal_fee"] + (product.commission or 0.0))
    db.commit()
    return result


# --- Working Capital ---

@router.post("/{session_id}/working-capital/evaluate")
def working_capital_evaluate(
    session_id: int,
    req: WorkingCapitalEvaluateRequest,
    db: Session = Depends(get_db),
) -> WorkingCapitalEvaluateResponse:
    session = _get_session(db, session_id)
    client = db.get(Client, req.client_id)
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    if not is_pj(client):
        raise HTTPException(status_code=400, detail="Capital de giro disponivel apenas para pessoa juridica")

    score = client.serasim_score or client.credit_score
    result = evaluate_working_capital(
        db=db,
        client_income=get_client_financial_base(client),
        client_score=score,
        amount=req.amount,
        term_months=req.term_months,
        selic_rate=session.selic_rate,
        bank_id=session.bank_id,
        financial_label=get_financial_label(client),
    )
    return WorkingCapitalEvaluateResponse(**result)


@router.post("/{session_id}/working-capital/approve")
def working_capital_approve(
    session_id: int,
    req: WorkingCapitalEvaluateRequest,
    db: Session = Depends(get_db),
) -> dict:
    session = _get_session(db, session_id)
    client = db.get(Client, req.client_id)
    product = db.get(Product, req.product_id)
    if client is None or product is None:
        raise HTTPException(status_code=404, detail="Client or product not found")
    if not is_pj(client):
        raise HTTPException(status_code=400, detail="Capital de giro disponivel apenas para pessoa juridica")

    score = client.serasim_score or client.credit_score
    evaluation = evaluate_working_capital(
        db=db,
        client_income=get_client_financial_base(client),
        client_score=score,
        amount=req.amount,
        term_months=req.term_months,
        selic_rate=session.selic_rate,
        bank_id=session.bank_id,
    )

    if not evaluation["approved"]:
        raise HTTPException(status_code=400, detail="; ".join(evaluation["reasons"]))

    opening_fee = evaluation["opening_fee"]
    try:
        loan = approve_loan(db, client.id, product.id, req.amount, evaluation["rate"], req.term_months)
    except TreasuryLiquidityError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    # Charge opening fee and product commission after disbursement.
    session.bank.capital = round(session.bank.capital + opening_fee + (product.commission or 0.0), 2)

    update_goal_progress(db, session_id, "loans_approved", 1)
    update_goal_progress(db, session_id, "revenue", opening_fee + product.commission)
    db.commit()

    return {
        "loan_id": loan.id,
        "amount": req.amount,
        "rate": evaluation["rate"],
        "monthly_payment": evaluation["monthly_payment"],
        "opening_fee": opening_fee,
    }


# --- Pension ---

@router.post("/{session_id}/pension/create")
def pension_create(
    session_id: int,
    req: PensionCreateRequest,
    db: Session = Depends(get_db),
) -> dict:
    session = _get_session(db, session_id)
    client = db.get(Client, req.client_id)
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")

    abs_day = (session.week_number - 1) * settings.days_per_session + session.current_day
    maturity_day = abs_day + req.maturity_months * 5  # ~5 game days per month

    pension = create_pension_fund(
        db=db,
        client_id=client.id,
        product_id=req.product_id,
        bank_id=session.bank_id,
        monthly_contribution=req.monthly_contribution,
        maturity_day=maturity_day,
        current_day=abs_day,
    )
    db.flush()

    update_goal_progress(db, session_id, "product_sales", 1)
    db.commit()

    return {
        "pension_id": pension.id,
        "monthly_contribution": pension.monthly_contribution,
        "admin_fee_pct": pension.admin_fee_pct,
        "maturity_day": maturity_day,
    }


@router.get("/{session_id}/portfolio/pensions")
def pension_list(session_id: int, db: Session = Depends(get_db)) -> PensionListResponse:
    session = _get_session(db, session_id)
    pensions = db.scalars(
        select(PensionFund).where(
            PensionFund.bank_id == session.bank_id,
            PensionFund.status.in_(["active", "matured"]),
        )
    ).all()
    return PensionListResponse(
        pensions=[
            PensionFundRead.model_validate({
                "id": p.id,
                "client_id": p.client_id,
                "client_name": p.client.name if getattr(p, "client", None) else None,
                "monthly_contribution": p.monthly_contribution,
                "admin_fee_pct": p.admin_fee_pct,
                "balance": p.balance,
                "total_contributed": p.total_contributed,
                "started_day": p.started_day,
                "maturity_day": p.maturity_day,
                "status": p.status,
            })
            for p in pensions
        ]
    )
