"""Motor de score comportamental baseado no historico do cliente."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.client import Account, Client
from app.models.loan import CreditCardAccount, Loan


def calculate_behavioral_score(client: Client) -> float:
    """Calcula score comportamental normalizado entre 0 e 1000."""
    total_payments = max(client.total_payments or 0, 1)
    on_time = client.on_time_payments or 0
    late = client.late_payments_count or 0
    relationship = client.relationship_months or 0
    products = client.products_count or 0
    commitment = min(max(client.income_commitment_ratio or 0.0, 0.0), 1.0)
    avg_balance = client.average_balance or 0.0
    income = max(client.income or 1.0, 1.0)
    serasim = client.serasim_score or 500

    payment_history = (on_time / total_payments) * 350
    external_score = (serasim / 1000) * 250
    relationship_pts = min(relationship, 60) / 60 * 120
    product_depth = min(products, 5) / 5 * 80
    low_commitment = (1 - commitment) * 100
    balance_strength = min(avg_balance / income, 1) * 100
    penalty = late * 20

    score = (
        payment_history
        + external_score
        + relationship_pts
        + product_depth
        + low_commitment
        + balance_strength
        - penalty
    )
    return round(max(0.0, min(1000.0, score)), 1)


def update_client_behavioral_metrics(db: Session, client: Client) -> None:
    """Atualiza metricas comportamentais observadas no relacionamento."""
    active_loans = db.scalar(
        select(Loan.id).where(Loan.client_id == client.id, Loan.status.in_(["active", "overdue"]))
    )
    active_cards = db.scalar(
        select(CreditCardAccount.id).where(
            CreditCardAccount.client_id == client.id,
            CreditCardAccount.status.in_(["active", "overdue", "blocked"]),
        )
    )
    loan_count = len(
        db.scalars(select(Loan.id).where(Loan.client_id == client.id, Loan.status.in_(["active", "overdue"]))).all()
    )
    card_count = len(
        db.scalars(
            select(CreditCardAccount.id).where(
                CreditCardAccount.client_id == client.id,
                CreditCardAccount.status.in_(["active", "overdue", "blocked"]),
            )
        ).all()
    )
    account_count = len(db.scalars(select(Account.id).where(Account.client_id == client.id)).all())
    client.products_count = loan_count + card_count + account_count

    monthly_obligations = sum(
        loan.monthly_payment or 0.0
        for loan in db.scalars(
            select(Loan).where(Loan.client_id == client.id, Loan.status.in_(["active", "overdue"]))
        ).all()
    )
    income = max(client.income or 1.0, 1.0)
    client.income_commitment_ratio = round(min(monthly_obligations / income, 1.0), 4)

    total_balance = sum(
        account.balance or 0.0
        for account in db.scalars(select(Account).where(Account.client_id == client.id)).all()
    )
    client.average_balance = round(total_balance, 2)

    if active_loans is None and active_cards is None and account_count == 0:
        client.products_count = 0

    client.behavioral_score = calculate_behavioral_score(client)


def update_all_behavioral_scores(db: Session, bank_id: int) -> None:
    """Recalcula o behavioral score de todos os clientes ativos do banco."""
    clients = db.scalars(
        select(Client).where(Client.bank_id == bank_id, Client.is_bank_client.is_(True))
    ).all()
    for client in clients:
        update_client_behavioral_metrics(db, client)
    db.flush()


def increment_relationship_months(db: Session, bank_id: int) -> None:
    """Incrementa meses de relacionamento ao final de cada semana de jogo."""
    clients = db.scalars(
        select(Client).where(Client.bank_id == bank_id, Client.is_bank_client.is_(True))
    ).all()
    for client in clients:
        client.relationship_months = (client.relationship_months or 0) + 1
    db.flush()


def record_payment_outcome(client: Client, *, on_time: bool) -> None:
    """Registra o desfecho de uma parcela no historico comportamental."""
    client.total_payments = (client.total_payments or 0) + 1
    if on_time:
        client.on_time_payments = (client.on_time_payments or 0) + 1
    else:
        client.late_payments_count = (client.late_payments_count or 0) + 1
