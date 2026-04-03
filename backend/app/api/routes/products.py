from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user
from app.database import get_db
from app.models.game import GameSession
from app.models.loan import Loan, Product
from app.models.user import User
from app.schemas.bank import CreateProductRequest, ProductRead, ProductRecommendationResponse, UpdateProductRequest


router = APIRouter(prefix="/game", tags=["products"])


def _build_recommendation(
    *,
    capital: float,
    reputation: int,
    selic: float,
    inflation: float,
    existing_types: set[str],
    default_rate: float,
) -> ProductRecommendationResponse:
    missing_priority = [
        product_type
        for product_type in [
            "credit_card",
            "insurance",
            "cdb",
            "personal_loan",
            "payroll_loan",
            "mortgage",
            "working_capital",
            "pension",
        ]
        if product_type not in existing_types
    ]
    preferred_missing = set(missing_priority[:2])
    strong_bank = capital > 500_000
    high_default = default_rate >= 0.15
    high_selic = selic > 10
    premium_bank = reputation > 70
    accessible_bank = reputation < 40
    suggested_type = "credit_card"
    commission = 55.0
    annual_fee = 0.0

    if strong_bank and not high_default:
        suggested_type = "payroll_loan" if "payroll_loan" in preferred_missing or "personal_loan" not in preferred_missing else "personal_loan"
        commission = 240.0 if suggested_type == "payroll_loan" else 190.0
        reasoning = "Banco capitalizado com baixa inadimplencia pode expandir credito com mais competitividade. A recomendacao prioriza margem e ganho de escala sem elevar demais o risco."
    elif strong_bank:
        suggested_type = "insurance" if "insurance" in preferred_missing else "credit_card"
        commission = 80.0 if suggested_type == "insurance" else 70.0
        annual_fee = 240.0 if suggested_type == "credit_card" else 0.0
        reasoning = "A inadimplencia esta alta para ampliar credito agora. Vale diversificar com receita recorrente e comissao previsivel para proteger o caixa."
    else:
        if "insurance" in preferred_missing:
            suggested_type = "insurance"
            commission = 65.0
        elif high_selic and "cdb" in preferred_missing:
            suggested_type = "cdb"
            commission = 45.0
        else:
            suggested_type = "credit_card"
            commission = 55.0
            annual_fee = 120.0 if not accessible_bank else 0.0
        reasoning = "Com capital limitado, o ideal e priorizar produtos de baixo risco e retorno recorrente. Assim o banco preserva caixa enquanto amplia a base de clientes."

    if high_selic and suggested_type in {"personal_loan", "payroll_loan"}:
        interest_rate = round(min(max(selic + (8.0 if suggested_type == "payroll_loan" else 11.0), 12.0), 35.0), 2)
    elif suggested_type == "credit_card":
        interest_rate = round(max(8.0, selic + (2.0 if high_selic else 1.0) + (inflation * 0.15)), 2)
    elif suggested_type == "cdb":
        interest_rate = round(max(selic - 1.5, 6.0), 2)
    else:
        interest_rate = 0.0

    if suggested_type == "credit_card" and high_selic and annual_fee == 0.0 and not accessible_bank:
        annual_fee = 180.0

    if premium_bank:
        min_credit_score = 700 if suggested_type in {"credit_card", "payroll_loan"} else 650
        min_income = 4_500.0 if suggested_type in {"credit_card", "insurance"} else 3_500.0
        annual_fee = annual_fee if suggested_type == "credit_card" else 0.0
    elif accessible_bank:
        min_credit_score = 420 if suggested_type == "credit_card" else 480
        min_income = 1_200.0 if suggested_type in {"credit_card", "insurance"} else 1_800.0
        if suggested_type == "credit_card":
            annual_fee = 0.0
    else:
        min_credit_score = 620 if suggested_type in {"personal_loan", "payroll_loan"} else 520
        min_income = 2_500.0 if suggested_type in {"personal_loan", "payroll_loan"} else 1_800.0

    if suggested_type in preferred_missing:
        reasoning = f"{reasoning} Como esse tipo ainda nao esta no portifolio, a recomendacao tambem ajuda a diversificar a oferta."

    names = {
        "credit_card": "Cartao Receita",
        "insurance": "Seguro Protecao",
        "cdb": "CDB Caixa Forte",
        "personal_loan": "Credito Expansao",
        "payroll_loan": "Consignado Prime",
    }

    return ProductRecommendationResponse(
        name=names[suggested_type],
        product_type=suggested_type,
        interest_rate=interest_rate,
        commission=commission,
        annual_fee=round(annual_fee, 2),
        min_credit_score=min_credit_score,
        min_income=round(min_income, 2),
        reasoning=reasoning,
    )


def _get_recommendation_session(db: Session, session_id: int, user: User | None) -> GameSession:
    session = db.execute(
        select(GameSession).options(joinedload(GameSession.bank)).where(GameSession.id == session_id)
    ).unique().scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    if session.user_id is not None and (user is None or session.user_id != user.id):
        raise HTTPException(status_code=403, detail="Session not available for this user")
    return session


@router.post("/{session_id}/product", response_model=ProductRead)
def create_product(
    session_id: int,
    payload: CreateProductRequest,
    db: Session = Depends(get_db),
) -> ProductRead:
    session = db.execute(
        select(GameSession).options(joinedload(GameSession.bank)).where(GameSession.id == session_id)
    ).unique().scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")

    product = Product(bank_id=session.bank_id, **payload.model_dump())
    db.add(product)
    db.commit()
    db.refresh(product)
    return ProductRead.model_validate(product)


@router.put("/{session_id}/product/{product_id}", response_model=ProductRead)
def update_product(
    session_id: int,
    product_id: int,
    payload: UpdateProductRequest,
    db: Session = Depends(get_db),
) -> ProductRead:
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")

    product = db.scalar(select(Product).where(Product.id == product_id, Product.bank_id == session.bank_id))
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")

    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(product, field, value)
    db.commit()
    db.refresh(product)
    return ProductRead.model_validate(product)


@router.delete("/{session_id}/product/{product_id}")
def delete_product(session_id: int, product_id: int, db: Session = Depends(get_db)) -> dict:
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")

    product = db.scalar(select(Product).where(Product.id == product_id, Product.bank_id == session.bank_id))
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")

    db.delete(product)
    db.commit()
    return {"success": True}


@router.post("/{session_id}/product/recommend", response_model=ProductRecommendationResponse)
def recommend_product(
    session_id: int,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_current_user),
) -> ProductRecommendationResponse:
    session = _get_recommendation_session(db, session_id, user)
    bank = session.bank
    products = db.scalars(select(Product).where(Product.bank_id == bank.id, Product.is_active.is_(True))).all()
    existing_types = {product.product_type for product in products}
    loans = db.scalars(select(Loan).join(Product, Product.id == Loan.product_id).where(Product.bank_id == bank.id)).all()
    total_loans = len(loans)
    defaulted_loans = sum(1 for loan in loans if loan.status == "defaulted")
    default_rate = defaulted_loans / total_loans if total_loans else 0.0
    return _build_recommendation(
        capital=bank.capital,
        reputation=bank.reputation,
        selic=session.selic_rate,
        inflation=session.inflation,
        existing_types=existing_types,
        default_rate=default_rate,
    )
