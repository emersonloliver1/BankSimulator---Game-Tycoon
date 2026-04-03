from fastapi import APIRouter

from app.api.routes.advanced_products import router as advanced_products_router
from app.api.routes.auth import router as auth_router
from app.api.routes.bank import router as bank_router
from app.api.routes.branch import router as branch_router
from app.api.routes.chat import router as chat_router
from app.api.routes.clients import router as clients_router
from app.api.routes.compliance import router as compliance_router
from app.api.routes.credit_committee import router as credit_committee_router
from app.api.routes.game import router as game_router
from app.api.routes.loans import router as loans_router
from app.api.routes.loan_portfolio import router as loan_portfolio_router
from app.api.routes.market import router as market_router
from app.api.routes.policy import router as policy_router
from app.api.routes.prestige import router as prestige_router
from app.api.routes.products import router as products_router
from app.api.routes.renegotiation import router as renegotiation_router
from app.api.routes.registration import router as registration_router
from app.api.routes.transactions import router as transactions_router
from app.api.routes.treasury import router as treasury_router


router = APIRouter(prefix="/api")
router.include_router(auth_router)
router.include_router(game_router)
router.include_router(clients_router)
router.include_router(compliance_router)
router.include_router(credit_committee_router)
router.include_router(chat_router)
router.include_router(loans_router)
router.include_router(loan_portfolio_router)
router.include_router(bank_router)
router.include_router(branch_router)
router.include_router(registration_router)
router.include_router(products_router)
router.include_router(renegotiation_router)
router.include_router(policy_router)
router.include_router(market_router)
router.include_router(prestige_router)
router.include_router(advanced_products_router)
router.include_router(transactions_router)
router.include_router(treasury_router)

__all__ = ["router"]
