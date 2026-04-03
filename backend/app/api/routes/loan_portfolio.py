from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.api.routes.loan_portfolio_helpers import approve_proposed_loan
from app.engine.collection import charge_card_client, charge_client, writeoff_card, writeoff_loan
from app.engine.collateral import validate_collateral
from app.engine.competitors import get_market_rates
from app.engine.credit_cards import issue_credit_card
from app.engine.loan_proposal import (
    estimate_acceptance_factors,
    estimate_acceptance_probability,
    generate_loan_proposal,
    simulate_client_reaction,
)
from app.engine.provisioning import calculate_total_provision, get_portfolio_by_rating
from app.engine.renegotiation import preview_card_renegotiation, preview_loan_renegotiation, submit_card_renegotiation, submit_loan_renegotiation
from app.models.bank import Agency, Bank
from app.models.client import Account, Client
from app.models.game import GameSession
from app.models.loan import CDBInvestment, CreditCardAccount, CreditCardInvoice, DailyProfitSnapshot, InsurancePolicy, Loan, LoanPayment, Product
from app.models.policy import BankPolicy
from app.models.renegotiation import RenegotiationCase
from app.schemas.loan import (
    AcceptanceEstimateRequest,
    AcceptanceEstimateResponse,
    ApproveLoanResponse,
    ClientReactionResponse,
    CollectionActionRequest,
    CollectionActionResponse,
    LoanDetailRead,
    LoanPaymentRead,
    LoanProposalRequest,
    LoanProposalResponse,
)
from app.schemas.renegotiation import RenegotiationSubmitRequest
from app.schemas.portfolio_loans import (
    AccountSummary,
    CreditCardSummary,
    IssueCreditCardRequest,
    IssueCreditCardResponse,
    PortfolioAccountsResponse,
    ProfitHistoryResponse,
    ProfitSnapshotRead,
    PortfolioCardsResponse,
    PortfolioLoansListResponse,
    PortfolioLoansSummary,
)
from app.schemas.provisioning import CollateralValidation, PortfolioProvisionResponse, RatingBreakdown
router = APIRouter(prefix="/game", tags=["loan-portfolio"])


def _get_session(db: Session, session_id: int) -> GameSession:
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


def _get_bank_loan_product(db: Session, session: GameSession, product_id: int | None = None) -> Product:
    query = select(Product).where(Product.bank_id == session.bank_id, Product.is_active.is_(True))
    if product_id is not None:
        product = db.scalar(query.where(Product.id == product_id))
        if product is None:
            raise HTTPException(status_code=404, detail="Product not found")
        if product.product_type not in ("personal_loan", "payroll_loan"):
            raise HTTPException(status_code=400, detail="Product is not compatible with the generic loan proposal flow")
        return product

    product = db.scalar(
        query.where(Product.product_type.in_(["personal_loan", "payroll_loan"]))
        .order_by(Product.product_type.asc(), Product.interest_rate.asc())
    )
    if product is None:
        raise HTTPException(status_code=404, detail="Loan product not found")
    return product


def _get_bank_product(db: Session, session: GameSession, product_id: int) -> Product:
    product = db.scalar(select(Product).where(Product.bank_id == session.bank_id, Product.id == product_id, Product.is_active.is_(True)))
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


def _get_bank_policy(db: Session, bank_id: int) -> BankPolicy | None:
    return db.scalar(select(BankPolicy).where(BankPolicy.bank_id == bank_id))


def _get_recent_cases(db: Session, bank_id: int) -> dict[tuple[str, int], RenegotiationCase]:
    rows = db.scalars(
        select(RenegotiationCase)
        .where(RenegotiationCase.bank_id == bank_id)
        .order_by(RenegotiationCase.created_at.desc(), RenegotiationCase.id.desc())
    ).all()
    latest: dict[tuple[str, int], RenegotiationCase] = {}
    for case in rows:
        latest.setdefault((case.target_type, case.target_id), case)
    return latest


def _serialize_loan_detail(
    db: Session,
    loan: Loan,
    current_day: int,
    latest_case: RenegotiationCase | None = None,
) -> LoanDetailRead:
    preview = preview_loan_renegotiation(db, loan, current_day)
    return LoanDetailRead(
        id=loan.id,
        client_id=loan.client_id,
        client_name=loan.client.name,
        product_name=loan.product.name,
        product_type=loan.product.product_type,
        amount=loan.amount,
        interest_rate=loan.interest_rate,
        term_months=loan.term_months,
        monthly_payment=loan.monthly_payment,
        status=loan.status,
        payments_made=loan.payments_made,
        missed_payments=loan.missed_payments,
        remaining_balance=loan.remaining_balance,
        approved_at=loan.approved_at,
        payments=[LoanPaymentRead.model_validate(payment) for payment in loan.payments],
        renegotiation_eligible=preview.eligible,
        renegotiation_status=None if latest_case is None else latest_case.status,
        last_renegotiation=None if latest_case is None else latest_case,
    )


def _get_session_loan(db: Session, session_id: int, loan_id: int) -> tuple[GameSession, Loan]:
    session = _get_session(db, session_id)
    loan = db.execute(
        select(Loan)
        .join(Agency, Agency.id == Loan.agency_id)
        .options(joinedload(Loan.client), joinedload(Loan.product), joinedload(Loan.payments), joinedload(Loan.agency))
        .where(Loan.id == loan_id, Agency.bank_id == session.bank_id)
    ).unique().scalar_one_or_none()
    if loan is None:
        raise HTTPException(status_code=404, detail="Loan not found")
    return session, loan


@router.get("/{session_id}/provision", response_model=PortfolioProvisionResponse)
def get_provision_summary(session_id: int, db: Session = Depends(get_db)) -> PortfolioProvisionResponse:
    session = _get_session(db, session_id)
    by_rating_raw = get_portfolio_by_rating(db, session.bank_id)
    total_provision = calculate_total_provision(db, session.bank_id)
    total_balance = round(sum(float(item["balance"]) for item in by_rating_raw.values()), 2)
    provision_ratio = round((total_provision / total_balance) if total_balance > 0 else 0.0, 4)
    by_rating = {
        rating: RatingBreakdown(
            count=int(values["count"]),
            balance=float(values["balance"]),
            provision=float(values["provision"]),
        )
        for rating, values in by_rating_raw.items()
    }
    return PortfolioProvisionResponse(
        total_provision=total_provision,
        total_balance=total_balance,
        provision_ratio=provision_ratio,
        by_rating=by_rating,
    )


@router.post("/{session_id}/collateral/validate")
def validate_collateral_endpoint(
    session_id: int,
    data: CollateralValidation,
    db: Session = Depends(get_db),
) -> dict[str, float | bool | str]:
    _get_session(db, session_id)
    result = validate_collateral(data.collateral_type, data.appraised_value, data.loan_amount)
    return {
        "collateral_type": data.collateral_type,
        "appraised_value": round(data.appraised_value, 2),
        "loan_amount": round(data.loan_amount, 2),
        "valid": bool(result["valid"]),
        "ltv_ratio": float(result["ltv"]),
        "rate_discount": float(result["rate_discount"]),
        "max_amount": float(result["max_amount"]),
        "max_ltv": float(result["max_ltv"]),
    }


@router.get("/{session_id}/loan-portfolio", response_model=PortfolioLoansSummary)
def get_loan_portfolio_summary(session_id: int, db: Session = Depends(get_db)) -> PortfolioLoansSummary:
    session = _get_session(db, session_id)
    renegotiations = db.scalars(
        select(RenegotiationCase).where(
            RenegotiationCase.bank_id == session.bank_id,
            RenegotiationCase.status == "accepted",
        )
    ).all()
    loans = db.scalars(
        select(Loan).join(Agency, Agency.id == Loan.agency_id).where(Agency.bank_id == session.bank_id)
    ).all()

    active_loans = [loan for loan in loans if loan.status in {"active", "overdue"}]
    overdue_loans = [loan for loan in loans if loan.missed_payments > 0 and loan.status in {"active", "overdue"}]
    defaulted_loans = [loan for loan in loans if loan.status == "defaulted"]
    total_outstanding = round(sum((loan.remaining_balance or 0.0) for loan in active_loans), 2)
    daily_revenue = db.scalar(
        select(func.coalesce(func.sum(LoanPayment.amount), 0.0))
        .join(Loan, Loan.id == LoanPayment.loan_id)
        .join(Agency, Agency.id == Loan.agency_id)
        .where(
            Agency.bank_id == session.bank_id,
            LoanPayment.paid_day == session.current_day,
            LoanPayment.status.in_(["paid", "late_paid"]),
        )
    ) or 0.0

    paid_off_loans = [loan for loan in loans if loan.status == "paid_off"]
    loan_profit = sum(
        (loan.payments_made * loan.monthly_payment) - (loan.amount - (loan.remaining_balance or 0))
        for loan in loans
        if loan.status in {"active", "paid_off", "overdue"}
    )

    loan_ids = [loan.id for loan in loans]
    late_fees_total = 0.0
    if loan_ids:
        late_fees_total = db.scalar(
            select(func.coalesce(func.sum(LoanPayment.late_interest_accrued), 0.0)).where(
                LoanPayment.loan_id.in_(loan_ids),
                LoanPayment.status.in_(["paid", "late_paid"]),
            )
        ) or 0.0

    cards = db.scalars(
        select(CreditCardAccount)
        .join(Agency, Agency.id == CreditCardAccount.agency_id)
        .where(Agency.bank_id == session.bank_id, CreditCardAccount.status != "defaulted")
    ).all()
    card_ids = [card.id for card in cards]
    card_late_fees = 0.0
    if card_ids:
        card_late_fees = db.scalar(
            select(func.coalesce(func.sum(CreditCardInvoice.late_interest_accrued), 0.0)).where(
                CreditCardInvoice.card_id.in_(card_ids),
                CreditCardInvoice.status.in_(["paid", "late_paid"]),
            )
        ) or 0.0

    card_fee_count = 0
    if card_ids:
        card_fee_count = db.scalar(
            select(func.count())
            .select_from(CreditCardInvoice)
            .where(CreditCardInvoice.card_id.in_(card_ids), CreditCardInvoice.status.in_(["paid", "late_paid"]))
        ) or 0

    product_ids = {card.product_id for card in cards}
    avg_annual_fee = 0.0
    if product_ids:
        avg_annual_fee = db.scalar(
            select(func.coalesce(func.avg(Product.annual_fee), 0.0)).where(Product.id.in_(product_ids))
        ) or 0.0

    card_profit = round(card_fee_count * (avg_annual_fee / 12.0) + card_late_fees, 2)
    pension_profit = db.scalar(
        select(func.coalesce(func.sum(DailyProfitSnapshot.pension_admin_revenue), 0.0)).where(
            DailyProfitSnapshot.bank_id == session.bank_id
        )
    ) or 0.0
    total_profit = round(loan_profit + late_fees_total + card_profit + pension_profit, 2)
    profit_margin = round((total_profit / total_outstanding * 100) if total_outstanding > 0 else 0.0, 1)

    denominator = len(active_loans) or 1
    return PortfolioLoansSummary(
        total_active_loans=len(active_loans),
        total_outstanding=total_outstanding,
        total_overdue=len(overdue_loans),
        total_defaulted=len(defaulted_loans),
        overdue_percentage=round((len(overdue_loans) / denominator) * 100, 2),
        daily_revenue=round(float(daily_revenue), 2),
        collection_dept_active=bool(session.bank.has_collection_dept),
        total_paid_off=len(paid_off_loans),
        loan_profit=round(loan_profit, 2),
        card_profit=round(card_profit, 2),
        late_fee_profit=round(late_fees_total + card_late_fees, 2),
        pension_profit=round(float(pension_profit), 2),
        total_profit=total_profit,
        profit_margin=profit_margin,
        renegotiated_cases=len(renegotiations),
        renegotiated_amount=round(sum(case.debt_amount for case in renegotiations), 2),
    )


@router.get("/{session_id}/loan-portfolio/profit-history", response_model=ProfitHistoryResponse)
def get_profit_history(
    session_id: int,
    days: int = Query(default=30, ge=1, le=365),
    db: Session = Depends(get_db),
) -> ProfitHistoryResponse:
    session = _get_session(db, session_id)
    min_day = max(1, session.current_day - days)
    snapshots = db.scalars(
        select(DailyProfitSnapshot)
        .where(DailyProfitSnapshot.bank_id == session.bank_id, DailyProfitSnapshot.day >= min_day)
        .order_by(DailyProfitSnapshot.day.asc())
    ).all()
    return ProfitHistoryResponse(snapshots=[ProfitSnapshotRead.model_validate(snapshot) for snapshot in snapshots])


@router.get("/{session_id}/loan-portfolio/loans", response_model=PortfolioLoansListResponse)
def list_portfolio_loans(session_id: int, db: Session = Depends(get_db)) -> PortfolioLoansListResponse:
    session = _get_session(db, session_id)
    recent_cases = _get_recent_cases(db, session.bank_id)
    loans = db.execute(
        select(Loan)
        .join(Agency, Agency.id == Loan.agency_id)
        .options(joinedload(Loan.client), joinedload(Loan.product), joinedload(Loan.payments))
        .where(Agency.bank_id == session.bank_id)
        .order_by(Loan.approved_at.desc())
    ).unique().scalars().all()
    return PortfolioLoansListResponse(
        loans=[
            _serialize_loan_detail(db, loan, session.current_day, recent_cases.get(("loan", loan.id)))
            for loan in loans
        ]
    )


@router.get("/{session_id}/loan-portfolio/overdue", response_model=PortfolioLoansListResponse)
def list_overdue_loans(session_id: int, db: Session = Depends(get_db)) -> PortfolioLoansListResponse:
    session = _get_session(db, session_id)
    recent_cases = _get_recent_cases(db, session.bank_id)
    loans = db.execute(
        select(Loan)
        .join(Agency, Agency.id == Loan.agency_id)
        .options(joinedload(Loan.client), joinedload(Loan.product), joinedload(Loan.payments))
        .where(Agency.bank_id == session.bank_id, Loan.missed_payments > 0)
        .order_by(Loan.missed_payments.desc(), Loan.approved_at.desc())
    ).unique().scalars().all()
    return PortfolioLoansListResponse(
        loans=[
            _serialize_loan_detail(db, loan, session.current_day, recent_cases.get(("loan", loan.id)))
            for loan in loans
        ]
    )


@router.get("/{session_id}/loan-portfolio/cards", response_model=PortfolioCardsResponse)
def list_credit_cards(session_id: int, db: Session = Depends(get_db)) -> PortfolioCardsResponse:
    session = _get_session(db, session_id)
    recent_cases = _get_recent_cases(db, session.bank_id)
    cards = db.execute(
        select(CreditCardAccount)
        .join(Agency, Agency.id == CreditCardAccount.agency_id)
        .options(joinedload(CreditCardAccount.client), joinedload(CreditCardAccount.product), joinedload(CreditCardAccount.invoices))
        .where(Agency.bank_id == session.bank_id)
        .order_by(CreditCardAccount.opened_at.desc())
    ).unique().scalars().all()

    payload = []
    for card in cards:
        preview = preview_card_renegotiation(db, card)
        latest_invoice = max(card.invoices, key=lambda item: item.due_day, default=None)
        overdue_amount = round(
            sum(invoice.amount - invoice.paid_amount for invoice in card.invoices if invoice.status in {"overdue", "defaulted"}),
            2,
        )
        latest_info = None
        if latest_invoice is not None:
            latest_info = {
                "amount": latest_invoice.amount,
                "paid_amount": latest_invoice.paid_amount,
                "due_day": latest_invoice.due_day,
                "paid_day": latest_invoice.paid_day,
                "late_interest_accrued": latest_invoice.late_interest_accrued,
                "missed_cycles": latest_invoice.missed_cycles,
                "status": latest_invoice.status,
            }
        payload.append(
            {
                "id": card.id,
                "client_id": card.client_id,
                "client_name": card.client.name,
                "card_product": card.product.name,
                "credit_limit": card.credit_limit,
                "used_amount": card.used_amount,
                "bill_status": "paid" if latest_invoice is None else latest_invoice.status,
                "overdue_amount": overdue_amount,
                "card_status": card.status,
                "bill_due_day": card.bill_due_day,
                "annual_fee": card.product.annual_fee or 0.0,
                "interest_rate": card.product.interest_rate or 0.0,
                "latest_invoice": latest_info,
                "renegotiation_eligible": preview.eligible,
                "renegotiation_status": None if recent_cases.get(("card", card.id)) is None else recent_cases[("card", card.id)].status,
                "last_renegotiation": recent_cases.get(("card", card.id)),
                "invoices": [
                    {
                        "id": inv.id,
                        "cycle_day": inv.cycle_day,
                        "due_day": inv.due_day,
                        "amount": inv.amount,
                        "paid_amount": inv.paid_amount,
                        "status": inv.status,
                        "paid_day": inv.paid_day,
                        "late_interest_accrued": inv.late_interest_accrued,
                        "missed_cycles": inv.missed_cycles,
                    }
                    for inv in sorted(card.invoices, key=lambda i: i.due_day)
                ],
            }
        )
    return PortfolioCardsResponse(cards=payload)


@router.get("/{session_id}/loan-portfolio/accounts", response_model=PortfolioAccountsResponse)
def list_portfolio_accounts(session_id: int, db: Session = Depends(get_db)) -> PortfolioAccountsResponse:
    session = _get_session(db, session_id)
    accounts = db.execute(
        select(Account)
        .join(Agency, Agency.id == Account.agency_id)
        .options(joinedload(Account.client))
        .where(Agency.bank_id == session.bank_id)
        .order_by(Account.opened_at.desc())
    ).unique().scalars().all()

    payload = [
        AccountSummary(
            id=account.id,
            client_id=account.client_id,
            client_name=account.client.name,
            account_type=account.account_type,
            account_number=account.account_number,
            balance=account.balance,
            opened_at=account.opened_at,
        )
        for account in accounts
    ]
    return PortfolioAccountsResponse(accounts=payload)


@router.post("/{session_id}/credit-card/{client_id}/issue", response_model=IssueCreditCardResponse)
def issue_client_credit_card(
    session_id: int,
    client_id: int,
    payload: IssueCreditCardRequest,
    db: Session = Depends(get_db),
) -> IssueCreditCardResponse:
    session = _get_session(db, session_id)
    client = db.get(Client, client_id)
    if client is None or client.game_session_id != session_id:
        raise HTTPException(status_code=404, detail="Client not found")

    if payload.product_id is None:
        raise HTTPException(status_code=400, detail="product_id is required")
    product = _get_bank_product(db, session, product_id=payload.product_id)
    if product.product_type != "credit_card":
        raise HTTPException(status_code=400, detail="Product is not a credit card")

    agency = db.scalar(select(Agency).where(Agency.bank_id == session.bank_id).order_by(Agency.id.asc()))
    if agency is None:
        raise HTTPException(status_code=404, detail="Agency not found")

    card = issue_credit_card(
        db,
        client=client,
        product=product,
        agency_id=agency.id,
        current_day=session.current_day,
        credit_limit=payload.credit_limit,
        used_amount=payload.used_amount,
        bank=session.bank,
    )
    session.bank.capital = round(session.bank.capital + product.commission, 2)
    db.commit()
    latest_invoice = max(card.invoices, key=lambda item: item.due_day)
    return IssueCreditCardResponse(
        card_id=card.id,
        client_id=card.client_id,
        credit_limit=card.credit_limit,
        used_amount=card.used_amount,
        due_day=latest_invoice.due_day,
        status=card.status,
    )


@router.post("/{session_id}/loan/{loan_id}/collect", response_model=CollectionActionResponse)
def collect_loan(
    session_id: int,
    loan_id: int,
    payload: CollectionActionRequest,
    db: Session = Depends(get_db),
) -> CollectionActionResponse:
    session, loan = _get_session_loan(db, session_id, loan_id)
    bank = db.get(Bank, session.bank_id)
    if bank is None:
        raise HTTPException(status_code=404, detail="Bank not found")

    if payload.action == "charge":
        result = charge_client(db, loan, bank, session.current_day)
    elif payload.action == "renegotiate":
        result = submit_loan_renegotiation(
            db,
            loan,
            bank,
            session.current_day,
            session.week_number,
            payload=RenegotiationSubmitRequest(offer_key="equilibrada"),
            origin="legacy_collect",
            force_accept=True,
        ).model_dump()
    elif payload.action == "writeoff":
        result = writeoff_loan(db, loan, bank)
    else:
        raise HTTPException(status_code=400, detail="Unsupported collection action")
    db.commit()
    return CollectionActionResponse.model_validate(result)


@router.post("/{session_id}/card/{card_id}/collect", response_model=CollectionActionResponse)
def collect_card(
    session_id: int,
    card_id: int,
    payload: CollectionActionRequest,
    db: Session = Depends(get_db),
) -> CollectionActionResponse:
    session = _get_session(db, session_id)
    card = db.execute(
        select(CreditCardAccount)
        .join(Agency, Agency.id == CreditCardAccount.agency_id)
        .options(
            joinedload(CreditCardAccount.client),
            joinedload(CreditCardAccount.invoices),
            joinedload(CreditCardAccount.product),
        )
        .where(CreditCardAccount.id == card_id, Agency.bank_id == session.bank_id)
    ).unique().scalar_one_or_none()
    if card is None:
        raise HTTPException(status_code=404, detail="Card not found")

    bank = db.get(Bank, session.bank_id)
    if bank is None:
        raise HTTPException(status_code=404, detail="Bank not found")

    if payload.action == "charge":
        result = charge_card_client(db, card, bank, session.current_day)
    elif payload.action == "renegotiate":
        result = submit_card_renegotiation(
            db,
            card,
            bank,
            session.current_day,
            session.week_number,
            payload=RenegotiationSubmitRequest(offer_key="equilibrada"),
            origin="legacy_collect",
            force_accept=True,
        ).model_dump()
    elif payload.action == "writeoff":
        result = writeoff_card(db, card, bank)
    else:
        raise HTTPException(status_code=400, detail="Unsupported action")
    db.commit()
    return CollectionActionResponse.model_validate(result)


@router.post("/{session_id}/loan-proposal/{client_id}", response_model=LoanProposalResponse)
def create_loan_proposal(
    session_id: int,
    client_id: int,
    product_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
) -> LoanProposalResponse:
    session = _get_session(db, session_id)
    client = db.get(Client, client_id)
    if client is None or client.game_session_id != session_id:
        raise HTTPException(status_code=404, detail="Client not found")

    product = _get_bank_loan_product(db, session, product_id=product_id)
    policy = _get_bank_policy(db, session.bank_id)
    market_context = get_market_rates(db, session)
    proposal = generate_loan_proposal(
        client=client,
        product=product,
        bank_policy=policy,
        selic_rate=session.selic_rate,
        economic_scenario=session.economic_scenario,
        market_avg_rate=float(market_context.get("average_rate", 0.0) or 0.0),
        market_context=market_context,
        db=db,
    )
    return LoanProposalResponse.model_validate(proposal)


@router.post("/{session_id}/loan-proposal/{client_id}/submit", response_model=ClientReactionResponse)
def submit_loan_proposal(
    session_id: int,
    client_id: int,
    payload: LoanProposalRequest,
    db: Session = Depends(get_db),
) -> ClientReactionResponse:
    session = _get_session(db, session_id)
    client = db.get(Client, client_id)
    if client is None or client.game_session_id != session_id:
        raise HTTPException(status_code=404, detail="Client not found")

    product = _get_bank_loan_product(db, session, product_id=payload.product_id)
    market_context = get_market_rates(db, session)
    enriched_market_context = {
        **market_context,
        "economic_scenario": session.economic_scenario,
    }

    if payload.preapproved:
        approve_proposed_loan(
            db=db,
            session_id=session_id,
            client_id=client_id,
            product_id=product.id,
            amount=payload.amount,
            term_months=payload.term_months,
            interest_rate=payload.interest_rate,
        )
        return ClientReactionResponse(
            accepted=True,
            reaction_type="accepted",
            reason="Emprestimo pre-aprovado contratado com sucesso",
            counter_proposal=None,
        )

    reaction = simulate_client_reaction(
        client,
        {
            "amount": payload.amount,
            "term_months": payload.term_months,
            "interest_rate": payload.interest_rate,
        },
        session.selic_rate,
        market_context=enriched_market_context,
    )
    return ClientReactionResponse.model_validate(reaction)


@router.post("/{session_id}/loan-proposal/{client_id}/estimate", response_model=AcceptanceEstimateResponse)
def estimate_loan_proposal_acceptance(
    session_id: int,
    client_id: int,
    payload: AcceptanceEstimateRequest,
    db: Session = Depends(get_db),
) -> AcceptanceEstimateResponse:
    session = _get_session(db, session_id)
    client = db.get(Client, client_id)
    if client is None or client.game_session_id != session_id:
        raise HTTPException(status_code=404, detail="Client not found")

    market_context = get_market_rates(db, session)
    enriched_market_context = {
        **market_context,
        "economic_scenario": session.economic_scenario,
    }
    proposal = {
        "amount": payload.amount,
        "term_months": payload.term_months,
        "interest_rate": payload.interest_rate,
    }
    acceptance_probability = estimate_acceptance_probability(
        client=client,
        proposal=proposal,
        selic_rate=session.selic_rate,
        market_context=enriched_market_context,
    )
    factors = estimate_acceptance_factors(
        client=client,
        proposal=proposal,
        selic_rate=session.selic_rate,
        market_context=enriched_market_context,
    )
    return AcceptanceEstimateResponse(acceptance_probability=acceptance_probability, factors=factors)


@router.post("/{session_id}/loan-proposal/{client_id}/accept-counter", response_model=ApproveLoanResponse)
def accept_counter_proposal(
    session_id: int,
    client_id: int,
    payload: LoanProposalRequest,
    db: Session = Depends(get_db),
) -> ApproveLoanResponse:
    session = _get_session(db, session_id)
    client = db.get(Client, client_id)
    if client is None or client.game_session_id != session_id:
        raise HTTPException(status_code=404, detail="Client not found")

    product = _get_bank_loan_product(db, session, product_id=payload.product_id)
    return approve_proposed_loan(
        db=db,
        session_id=session_id,
        client_id=client_id,
        product_id=product.id,
        amount=payload.amount,
        term_months=payload.term_months,
        interest_rate=payload.interest_rate,
    )


@router.get("/{session_id}/card/{card_id}/recommend-increase")
def recommend_card_limit_increase(
    session_id: int,
    card_id: int,
    db: Session = Depends(get_db),
):
    from app.engine.credit_cards import recommend_limit_increase
    from app.models.loan import CreditCardAccount as CreditCardAccountModel
    from app.models.game import GameSession as GameSessionModel

    session = db.get(GameSessionModel, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")

    card = db.get(CreditCardAccountModel, card_id)
    if card is None:
        raise HTTPException(status_code=404, detail="Card not found")

    client = card.client
    bank = session.bank

    result = recommend_limit_increase(db=db, client=client, card=card, bank=bank)
    return result


@router.get("/{session_id}/portfolio/insurance")
def get_insurance_policies(session_id: int, db: Session = Depends(get_db)):
    session = _get_session(db, session_id)
    policies = db.scalars(
        select(InsurancePolicy)
        .where(InsurancePolicy.bank_id == session.bank_id)
        .order_by(InsurancePolicy.status, InsurancePolicy.started_day.desc())
    ).all()
    return [
        {
            "id": p.id,
            "client_id": p.client_id,
            "client_name": p.client.name if p.client else "N/A",
            "product_name": p.product.name if p.product else "Seguro",
            "monthly_premium": p.monthly_premium,
            "coverage_type": p.coverage_type,
            "status": p.status,
            "started_day": p.started_day,
            "last_charged_day": p.last_charged_day,
            "missed_payments": p.missed_payments,
        }
        for p in policies
    ]


@router.get("/{session_id}/portfolio/cdb")
def get_cdb_investments(session_id: int, db: Session = Depends(get_db)):
    session = _get_session(db, session_id)
    investments = db.scalars(
        select(CDBInvestment)
        .where(CDBInvestment.bank_id == session.bank_id)
        .order_by(CDBInvestment.status, CDBInvestment.started_day.desc())
    ).all()
    return [
        {
            "id": cdb.id,
            "client_id": cdb.client_id,
            "client_name": cdb.client.name if cdb.client else "N/A",
            "amount": cdb.amount,
            "annual_rate": cdb.annual_rate,
            "annual_rate_pct": round(cdb.annual_rate * 100, 2),
            "started_day": cdb.started_day,
            "maturity_day": cdb.maturity_day,
            "days_remaining": max(0, cdb.maturity_day - (session.current_day + (session.week_number - 1) * 5)),
            "status": cdb.status,
            "accrued_interest": round(cdb.accrued_interest, 2),
            "total_value": round(cdb.amount + cdb.accrued_interest, 2),
        }
        for cdb in investments
    ]


@router.get("/{session_id}/cdb/selic-info")
def get_selic_info(session_id: int, db: Session = Depends(get_db)):
    session = _get_session(db, session_id)
    selic = session.selic_rate
    return {
        "selic_rate": selic,
        "selic_daily": round(selic / 100 / 252, 6),
        "economic_scenario": session.economic_scenario,
        "suggested_terms": [
            {"days": 15, "label": "15 dias", "estimated_return_pct": round(selic / 252 * 15, 2)},
            {"days": 30, "label": "30 dias", "estimated_return_pct": round(selic / 252 * 30, 2)},
            {"days": 60, "label": "60 dias", "estimated_return_pct": round(selic / 252 * 60, 2)},
            {"days": 90, "label": "90 dias", "estimated_return_pct": round(selic / 252 * 90, 2)},
            {"days": 180, "label": "180 dias", "estimated_return_pct": round(selic / 252 * 180, 2)},
        ],
    }
