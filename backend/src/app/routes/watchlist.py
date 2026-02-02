from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

import app.services.watchlist as watchlist_service
from app.core.auth import oauth2_scheme
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.schemas.watchlist import WatchlistCreate, WatchlistItem

api_router = APIRouter(
    prefix="/watchlist",
    tags=["Watchlist"],
)

@api_router.post("/", response_model=WatchlistItem, status_code=status.HTTP_201_CREATED)
async def add_to_watchlist(
    item: WatchlistCreate,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> WatchlistItem:
    user = get_current_user(token, db)
    try:
        return watchlist_service.add_watchlist(db, item, user.id)
    except ValueError as exc:
        # treat duplicates as 200 with existing entry, but service already returns existing
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

@api_router.get("/", response_model=list[WatchlistItem])
async def get_watchlist(
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> list[WatchlistItem]:
    user = get_current_user(token, db)
    return watchlist_service.get_watchlist_for_user(db, user.id)

@api_router.delete("/{auction_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_watchlist_item(
    auction_id: int,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> None:
    user = get_current_user(token, db)
    try:
        watchlist_service.remove_watchlist(db, auction_id, user.id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))

@api_router.get("/{auction_id}", response_model=WatchlistItem)
async def get_watchlist_item(
    auction_id: int,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> WatchlistItem | None:
    user = get_current_user(token, db)
    try:
        return watchlist_service.get_watchlist_item(db, auction_id, user.id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
