from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

import app.services.order as order_service
from app.core.auth import oauth2_scheme
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.schemas.order import Order

api_router = APIRouter(
    prefix="/order",
    tags=["Order"],
)

@api_router.get("/", response_model=list[Order])
async def get_orders(
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> list[Order]:
    user = get_current_user(token, db)
    try:
        return order_service.get_orders_for_buyer(db, user.id, user.id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc))

@api_router.get("/{order_id}", response_model=Order)
async def get_order(
    order_id: int,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> Order:
    user = get_current_user(token, db)
    try:
        return order_service.get_order(db, order_id, user.id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
