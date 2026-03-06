from fastapi import APIRouter

from app.api.routes.auth import router as auth_router
from app.api.routes.bank import router as bank_router
from app.api.routes.clients import router as clients_router
from app.api.routes.game import router as game_router
from app.api.routes.loans import router as loans_router


router = APIRouter(prefix="/api")
router.include_router(auth_router)
router.include_router(game_router)
router.include_router(clients_router)
router.include_router(loans_router)
router.include_router(bank_router)

__all__ = ["router"]
