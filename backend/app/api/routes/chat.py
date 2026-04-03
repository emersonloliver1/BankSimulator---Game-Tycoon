"""Chat / negotiation endpoints for BankSim."""

from __future__ import annotations

import random
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.auth import require_user
from app.database import get_db
from app.engine.client_recommendations import get_portfolio_opportunities
from app.engine.chat_service import (
    MAX_TURNS,
    MIN_TURNS,
    calculate_acceptance_chance,
    get_client_response,
    get_dialogue_options,
    resolve_offer,
)
from app.models.client import Client
from app.models.game import GameSession
from app.models.loan import Product
from app.models.user import User

router = APIRouter(prefix="/game", tags=["chat"])


# ---------------------------------------------------------------------------
# Request / Response schemas
# ---------------------------------------------------------------------------


class ChatStartRequest(BaseModel):
    product_id: int


class DialogueOption(BaseModel):
    id: str
    text: str
    quality: str


class ChatStartResponse(BaseModel):
    greeting: str
    options: list[DialogueOption]
    turn: int
    total_turns: int
    client_personality: str | None = None


class ChatInteractRequest(BaseModel):
    choice_id: str
    choice_quality: str
    turn: int
    total_turns: int
    good_turns: int
    bad_turns: int
    product_id: int


class ClientResponsePayload(BaseModel):
    text: str
    mood: str


class ChatInteractResponse(BaseModel):
    client_response: ClientResponsePayload
    next_options: list[DialogueOption]
    is_final: bool


class ChatResolveRequest(BaseModel):
    product_id: int
    good_turns: int
    bad_turns: int
    demand_match: bool


class ChatResolveResponse(BaseModel):
    accepted: bool
    chance: float
    message: str


class PortfolioClientItem(BaseModel):
    id: int
    name: str
    person_type: str = "pf"
    income: float
    monthly_revenue: float | None = None
    credit_score: int
    risk_profile: str
    satisfaction: int
    internal_score: int
    personality: str | None = None
    cpf: str | None = None
    cnpj: str | None = None
    serasim_score: int | None = None
    is_bank_client: bool = True
    relationship_start: datetime | None = None
    company_legal_name: str | None = None
    trade_name: str | None = None
    company_size: str | None = None
    products_count: int = 0

    class Config:
        from_attributes = True


class PortfolioClientsResponse(BaseModel):
    clients: list[PortfolioClientItem] = Field(default_factory=list)


class PortfolioOpportunityProduct(BaseModel):
    product_id: int
    name: str
    product_type: str
    interest_rate: float
    commission: float
    annual_fee: float
    min_credit_score: int
    min_income: float
    eligible: bool
    reasoning: str
    recommended: bool


class PortfolioOpportunityItem(BaseModel):
    client_id: int
    client_name: str
    client_personality: str | None = None
    products_count: int
    opportunity_score: int
    conversion_chance: float
    expected_commission: float
    risk_level: str
    action_hint: str
    reasoning: str
    top_product: PortfolioOpportunityProduct
    client: PortfolioClientItem


class PortfolioOpportunitiesResponse(BaseModel):
    opportunities: list[PortfolioOpportunityItem] = Field(default_factory=list)
    total: int = 0


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _get_session_for_user(
    db: Session, session_id: int, user: User
) -> GameSession:
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    if session.user_id is not None and session.user_id != user.id:
        raise HTTPException(status_code=403, detail="Session does not belong to user")
    return session


def _get_client_in_session(
    db: Session, client_id: int, session: GameSession
) -> Client:
    client = db.scalar(
        select(Client).where(
            Client.id == client_id,
            Client.game_session_id == session.id,
        )
    )
    if client is None:
        # Fallback: portfolio client from same bank
        client = db.scalar(
            select(Client).where(
                Client.id == client_id,
                Client.bank_id == session.bank_id,
            )
        )
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found in session")
    return client


def _get_product(db: Session, product_id: int) -> Product:
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@router.post("/{session_id}/chat/{client_id}/start", response_model=ChatStartResponse)
def chat_start(
    session_id: int,
    client_id: int,
    payload: ChatStartRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
) -> ChatStartResponse:
    session = _get_session_for_user(db, session_id, user)
    client = _get_client_in_session(db, client_id, session)
    product = _get_product(db, payload.product_id)

    product_type = product.product_type
    min_t = MIN_TURNS.get(product_type, 2)
    max_t = MAX_TURNS.get(product_type, 4)
    total_turns = random.randint(min_t, max_t)

    turn = 1
    options = get_dialogue_options(client, product, turn, total_turns)

    personality = client.personality or "cauteloso"
    greetings = {
        "receptivo": f"Ola! Que bom estar aqui. Sou {client.name}, como posso ser ajudado?",
        "cauteloso": f"Bom dia. Sou {client.name}. Gostaria de entender melhor o que voces oferecem.",
        "impaciente": f"Oi, sou {client.name}. Vamos direto ao assunto, por favor.",
        "desconfiado": f"Boa tarde. {client.name}. Espero que nao tentem me empurrar nada.",
        "fiel": f"Ola! Sou {client.name}, cliente de longa data. Bom estar de volta!",
    }
    greeting = greetings.get(personality, f"Ola, sou {client.name}.")

    return ChatStartResponse(
        greeting=greeting,
        options=[DialogueOption(**o) for o in options],
        turn=turn,
        total_turns=total_turns,
        client_personality=client.personality,
    )


@router.post("/{session_id}/chat/{client_id}/interact", response_model=ChatInteractResponse)
def chat_interact(
    session_id: int,
    client_id: int,
    payload: ChatInteractRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
) -> ChatInteractResponse:
    session = _get_session_for_user(db, session_id, user)
    client = _get_client_in_session(db, client_id, session)
    product = _get_product(db, payload.product_id)

    response = get_client_response(
        client, product, payload.choice_quality, payload.turn, payload.total_turns
    )

    is_final = payload.turn >= payload.total_turns

    if is_final:
        next_options: list[dict] = []
    else:
        next_turn = payload.turn + 1
        next_options = get_dialogue_options(client, product, next_turn, payload.total_turns)

    return ChatInteractResponse(
        client_response=ClientResponsePayload(text=response["text"], mood=response["mood"]),
        next_options=[DialogueOption(**o) for o in next_options],
        is_final=is_final,
    )


@router.post("/{session_id}/chat/{client_id}/resolve", response_model=ChatResolveResponse)
def chat_resolve(
    session_id: int,
    client_id: int,
    payload: ChatResolveRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
) -> ChatResolveResponse:
    session = _get_session_for_user(db, session_id, user)
    client = _get_client_in_session(db, client_id, session)
    product = _get_product(db, payload.product_id)

    chance = calculate_acceptance_chance(
        client, product, payload.good_turns, payload.bad_turns, payload.demand_match
    )
    accepted = resolve_offer(chance)

    if accepted:
        personality = client.personality or "cauteloso"
        accept_msgs = {
            "receptivo": "Otimo! Vamos fechar! Estou muito satisfeito com o atendimento.",
            "cauteloso": "Depois de analisar tudo, acho que vale a pena. Vamos em frente.",
            "impaciente": "Finalmente! Vamos fechar logo antes que eu mude de ideia.",
            "desconfiado": "Tudo bem... vou aceitar, mas espero que cumpram o combinado.",
            "fiel": "Claro! Confio no banco. Vamos fechar!",
        }
        message = accept_msgs.get(personality, "Ok, vou aceitar a proposta.")
    else:
        personality = client.personality or "cauteloso"
        reject_msgs = {
            "receptivo": "Agradeco a atencao, mas desta vez vou deixar passar.",
            "cauteloso": "Nao me senti seguro o suficiente. Vou pensar melhor.",
            "impaciente": "Nao, obrigado. Demorou demais e nao me convenceu.",
            "desconfiado": "Sabia que nao ia valer a pena. Nao vou aceitar.",
            "fiel": "Desta vez nao, mas continuo como cliente do banco.",
        }
        message = reject_msgs.get(personality, "Nao, obrigado. Nao vou aceitar desta vez.")

    return ChatResolveResponse(
        accepted=accepted,
        chance=round(chance, 4),
        message=message,
    )


@router.get("/{session_id}/portfolio/clients", response_model=PortfolioClientsResponse)
def get_portfolio_clients(
    session_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
) -> PortfolioClientsResponse:
    session = _get_session_for_user(db, session_id, user)

    clients = db.scalars(
        select(Client)
        .where(
            Client.bank_id == session.bank_id,
            Client.is_bank_client.is_(True),
        )
        .options(
            selectinload(Client.accounts),
            selectinload(Client.loans),
            selectinload(Client.credit_cards),
        )
    ).all()

    items: list[PortfolioClientItem] = []
    for c in clients:
        item = PortfolioClientItem.model_validate(c)
        item.products_count = len(c.accounts) + len(c.loans) + len(c.credit_cards)
        items.append(item)

    return PortfolioClientsResponse(clients=items)


@router.get("/{session_id}/portfolio/opportunities", response_model=PortfolioOpportunitiesResponse)
def get_portfolio_opportunities_endpoint(
    session_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
) -> PortfolioOpportunitiesResponse:
    session = _get_session_for_user(db, session_id, user)

    clients = db.scalars(
        select(Client)
        .where(
            Client.bank_id == session.bank_id,
            Client.is_bank_client.is_(True),
        )
        .options(
            selectinload(Client.accounts),
            selectinload(Client.loans),
            selectinload(Client.credit_cards),
        )
    ).all()

    products = db.scalars(
        select(Product)
        .where(
            Product.bank_id == session.bank_id,
            Product.is_active.is_(True),
        )
    ).all()

    raw_opportunities = get_portfolio_opportunities(clients, products)

    items: list[PortfolioOpportunityItem] = []
    client_map = {client.id: client for client in clients}
    for item in raw_opportunities:
        source_client = client_map[item["client_id"]]
        client_snapshot = PortfolioClientItem.model_validate(source_client)
        client_snapshot.products_count = len(source_client.accounts) + len(source_client.loans) + len(source_client.credit_cards)
        items.append(
            PortfolioOpportunityItem(
                **item,
                client=client_snapshot,
            )
        )

    return PortfolioOpportunitiesResponse(
        opportunities=items,
        total=len(items),
    )
