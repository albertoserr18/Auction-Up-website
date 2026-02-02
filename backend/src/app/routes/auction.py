from typing import Annotated

from fastapi import APIRouter, Depends, Query, Path, HTTPException, status
from sqlalchemy.orm import Session

import app.services.auction as auction_service
from app.core.auth import oauth2_scheme
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.schemas.auction import (
    AuctionCreate,
    AuctionUpdate,
    Auction,
)

api_router = APIRouter(
    prefix="/auctions",
    tags=["Auctions"],
)

# List auctions - Public endpoint for browsing, but returns user's auctions if authenticated
@api_router.get("/")
async def get_auctions(
    db: Annotated[Session, Depends(get_db)],
    category_id: int | None = Query(None, description="Filter by category ID"),
    search: str | None = Query(None, description="Search by keyword"),
    sort: str | None = Query(None, description="Sort order: newest, highestBid, etc."),
    page: int | None = Query(1, ge=1, description="Page number"),
) -> list[Auction]:
    # If category_id provided, use that (public)
    if category_id:
        return auction_service.get_auctions_by_category(db=db, category_id=category_id)
    
    # Public: return all active auctions (no authentication required)
    return auction_service.get_all_active_auctions(db=db)

# Get current user's auctions (authenticated) - Must be before /{auction_id}
@api_router.get("/my")
async def get_my_auctions(
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> list[Auction]:
    """Get all auctions created by the currently authenticated user."""
    user = get_current_user(token, db)
    return auction_service.get_auctions(db=db, seller_id=user.id)

# Get auctions won by current user (authenticated) - Must be before /{auction_id}
@api_router.get("/won")
async def get_won_auctions(
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> list[Auction]:
    """Get all auctions won by the currently authenticated user."""
    user = get_current_user(token, db)
    return auction_service.get_won_auctions(db=db, user_id=user.id)

# Get auctions lost by current user (authenticated) - Must be before /{auction_id}
@api_router.get("/lost")
async def get_lost_auctions(
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> list[Auction]:
    """Get all auctions where the user bid but did not win."""
    user = get_current_user(token, db)
    return auction_service.get_lost_auctions(db=db, user_id=user.id)

# Get auctions by user ID (public) - Must be before /{auction_id}
@api_router.get("/user/{user_id}")
async def get_auctions_by_user(
    user_id: int,
    db: Annotated[Session, Depends(get_db)],
) -> list[Auction]:
    """Get all auctions created by a specific user (public endpoint)."""
    return auction_service.get_auctions(db=db, seller_id=user_id)

# List by category - Public endpoint - Must be before /{auction_id}
@api_router.get("/category/{category_id}")
async def get_auctions_by_category(
    category_id: Annotated[int, Path(..., description="Category ID")],
    db: Annotated[Session, Depends(get_db)],
) -> list[Auction]:
    """Get all auctions in a category. Public endpoint - no authentication required."""
    return auction_service.get_auctions_by_category(db=db, category_id=category_id)

# Search auctions - Must be before /{auction_id} - Public endpoint
@api_router.get("/search")
async def search_auctions(
    db: Annotated[Session, Depends(get_db)],
    q: str = Query(..., description="Keyword to search auctions by title"),
) -> list[Auction]:
    """Search auctions by title. Public endpoint - no authentication required."""
    return auction_service.search_auctions(db=db, search_term=q)

# Get single auction by id - Public endpoint - Must be last to avoid conflicts
@api_router.get("/{auction_id}")
async def get_auction_by_id(
    auction_id: Annotated[int, Path(..., description="Auction ID")],
    db: Annotated[Session, Depends(get_db)],
) -> Auction:
    """Get a single auction by ID. Public endpoint - no authentication required."""
    return auction_service.get_auction(db=db, auction_id=auction_id, user_id=None)

# Create auction
@api_router.post("/")
async def create_auction(
    auction: AuctionCreate,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> Auction:
    from app.core.websocket import manager
    
    user = get_current_user(token, db)
    new_auction = auction_service.create_auction(db=db, auction=auction, seller_id=user.id)
    
    # Broadcast new auction to all connected clients
    try:
        auction_data = Auction.model_validate(new_auction).model_dump()
        event = manager.format_event("auction_created", auction_data)
        await manager.broadcast(event)
    except Exception as e:
        print(f"Error broadcasting auction creation: {e}")
    
    return new_auction

# Update auction (seller only)
@api_router.put("/{auction_id}")
async def update_auction(
    auction_id: Annotated[int, Path(..., description="Auction ID")],
    updates: AuctionUpdate,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> Auction:
    user = get_current_user(token, db)
    return auction_service.update_auction(
        db=db,
        auction_id=auction_id,
        data=updates,
        seller_id=user.id,
    )

# Delete auction (seller or admin)
@api_router.delete("/{auction_id}")
async def delete_auction(
    auction_id: Annotated[int, Path(..., description="Auction ID")],
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> None:
    user = get_current_user(token, db)
    auction_service.delete_auction(db=db, auction_id=auction_id, seller_id=user.id, user_role=user.role)
