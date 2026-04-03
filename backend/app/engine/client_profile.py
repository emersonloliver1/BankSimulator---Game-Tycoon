from __future__ import annotations

from app.models.client import Client


PF = "pf"
PJ = "pj"


def is_pj(client: Client) -> bool:
    person_type = client.person_type or PF
    if person_type == PJ:
        return True

    company_hints = bool(
        client.cnpj
        or client.company_legal_name
        or client.trade_name
        or client.company_size
        or client.business_context
        or client.monthly_revenue
    )

    if person_type == PF and client.cpf and not company_hints:
        return False

    # Compatibilidade com clientes legados/criados em testes sem person_type explicito.
    return bool(company_hints or client.demand_type == "request_working_capital")


def get_client_financial_base(client: Client, *, verified: bool = True) -> float:
    if is_pj(client):
        if verified and client.income_verified and client.actual_income is not None:
            return float(client.actual_income)
        return float(client.monthly_revenue or client.income or 0.0)
    if verified and client.income_verified and client.actual_income is not None:
        return float(client.actual_income)
    return float(client.income or 0.0)


def get_client_display_name(client: Client) -> str:
    if is_pj(client):
        return client.trade_name or client.company_legal_name or client.name
    return client.name


def get_client_document(client: Client) -> str | None:
    if is_pj(client):
        return client.cnpj
    return client.cpf


def get_client_document_label(client: Client) -> str:
    return "CNPJ" if is_pj(client) else "CPF"


def get_financial_label(client: Client) -> str:
    return "Faturamento mensal" if is_pj(client) else "Renda mensal"
