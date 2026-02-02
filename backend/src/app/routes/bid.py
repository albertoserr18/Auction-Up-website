from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import desc

from app.core.auth import oauth2_scheme
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.bid import Bid 
from app.models.auction import Auction
from app.schemas.bid import BidCreate
from app.schemas.bid import Bid as BidSchema

api_router = APIRouter(
    prefix="/bid",
    tags=["Bid"],
)


@api_router.get("/auction/{auction_id}")
async def get_bids_for_auction(
    auction_id: int,
    db: Annotated[Session, Depends(get_db)],
) -> list[BidSchema]:
    """Get all bids for a specific auction."""
    bids = (
        db.query(Bid)
        .filter(Bid.auction_id == auction_id)
        .order_by(desc(Bid.amount))
        .all()
    )
    return bids


@api_router.post("/auction/{auction_id}")
async def place_bid(
    auction_id: int,
    bid: BidCreate,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> BidSchema:
    """Place a new bid on an auction."""
    from app.models.auction import Auction
    from app.core.websocket import manager
    from app.schemas.auction import Auction as AuctionSchema
    
    user = get_current_user(token, db)

    # Fetch the auction to validate and update
    auction = db.query(Auction).filter(Auction.id == auction_id).first()
    if not auction:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Auction not found"
        )

    # Validate bid amount is higher than current bid
    if bid.amount <= auction.current_bid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Bid must be higher than current bid of ${auction.current_bid:.2f}"
        )

    try:
        payload = bid.model_dump(exclude_unset=True)  # Pydantic v2
    except AttributeError:
        payload = bid.dict(exclude_unset=True)        # Pydantic v1 fallback

    bid_obj = Bid(**payload)
    bid_obj.auction_id = auction_id
    # model uses bidder_id, not user_id
    bid_obj.bidder_id = user.id 

    # Get the previous highest bidder (if any) to notify them they've been outbid
    # We need to find the highest bidder who is NOT the current bidder
    # This should be done BEFORE we add the new bid
    previous_highest_bid = (
        db.query(Bid)
        .filter(Bid.auction_id == auction_id)
        .filter(Bid.bidder_id != user.id)  # Exclude current bidder's bids
        .order_by(desc(Bid.amount))
        .first()
    )
    
    # Also check if the auction's current_bid was set by someone else
    # If current_bid > starting_bid, someone has bid before
    previous_highest_bidder_id = None
    if previous_highest_bid:
        previous_highest_bidder_id = previous_highest_bid.bidder_id
    elif auction.current_bid > auction.starting_bid:
        # Someone has bid (current_bid was updated), find who had the highest bid
        # This handles the case where the auction.current_bid was updated but we need to find the bidder
        highest_bidder_bid = (
            db.query(Bid)
            .filter(Bid.auction_id == auction_id)
            .filter(Bid.bidder_id != user.id)
            .order_by(desc(Bid.amount))
            .first()
        )
        if highest_bidder_bid:
            previous_highest_bidder_id = highest_bidder_bid.bidder_id

    # Update the auction's current_bid
    auction.current_bid = bid.amount
    from datetime import datetime, timezone
    auction.last_updated_at = datetime.now(timezone.utc)

    db.add(bid_obj)
    db.commit()
    db.refresh(bid_obj)
    db.refresh(auction)
    
    # Create notification for previous highest bidder if they exist and are different from current bidder
    if previous_highest_bidder_id and previous_highest_bidder_id != user.id:
        from app.repository.notification import NotificationRepository
        from app.schemas.notification import NotificationCreate
        
        try:
            notification_data = NotificationCreate(
                user_id=previous_highest_bidder_id,
                message=f"You've been outbid on '{auction.title}'. New highest bid: ${bid.amount:.2f}",
                type="bid_outbid",
                related_auction_id=auction_id,
            )
            NotificationRepository.create(db, notification_data)
            db.commit()
            print(f"Created outbid notification for user {previous_highest_bidder_id}")
        except Exception as e:
            print(f"Error creating outbid notification: {e}")
            import traceback
            traceback.print_exc()
    
    # Broadcast bid event to all subscribers of this auction
    try:
        bid_data = BidSchema.model_validate(bid_obj).model_dump()
        bid_event = manager.format_event("bid_placed", bid_data)
        await manager.broadcast_to_auction(auction_id, bid_event)
        print(f"Broadcasted bid_placed event for auction {auction_id}")
        
        # Also broadcast auction update with new current_bid
        # Need to load seller and category for the schema
        auction_with_relations = (
            db.query(Auction)
            .options(joinedload(Auction.seller), joinedload(Auction.category))
            .filter(Auction.id == auction_id)
            .first()
        )
        
        if auction_with_relations:
            auction_data = AuctionSchema.model_validate(auction_with_relations).model_dump()
            auction_event = manager.format_event("auction_updated", auction_data)
            await manager.broadcast_to_auction(auction_id, auction_event)
            print(f"Broadcasted auction_updated event for auction {auction_id}")
            
            # Broadcast to all connections (for auction list updates)
            await manager.broadcast(auction_event)
    except Exception as e:
        print(f"Error broadcasting bid: {e}")
        import traceback
        traceback.print_exc()
    
    return bid_obj


@api_router.get("/user/{user_id}")
async def get_bids_by_user(
    user_id: int,
    db: Annotated[Session, Depends(get_db)],
) -> list[BidSchema]:
    """Get all bids made by a specific user."""
    bids = (
        db.query(Bid)
        .filter(Bid.bidder_id == user_id) 
        .order_by(desc(Bid.created_at))
        .all()
    )
    return bids


@api_router.get("/auction/{auction_id}/highest")
async def get_highest_bid_for_auction(
    auction_id: int,
    db: Annotated[Session, Depends(get_db)],
) -> BidSchema | None:
    """Get the highest bid for a specific auction."""
    bid = (
        db.query(Bid)
        .filter(Bid.auction_id == auction_id) 
        .order_by(desc(Bid.amount))
        .first()
    )
    return bid
