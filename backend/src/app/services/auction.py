from sqlalchemy import or_
from sqlalchemy.orm import Session
from app.models.auction import Auction
from app.repository.auction import AuctionRepository
from app.repository.bid import BidRepository
from app.repository.notification import NotificationRepository
from app.schemas.auction import AuctionCreate, AuctionUpdate
from app.schemas.notification import NotificationCreate

def process_ended_auctions_notifications(db: Session) -> None:
    """
    Process ended auctions and send win/lose notifications to bidders.
    This function checks for auctions that have ended and sends notifications
    to winners and losers if notifications haven't been sent yet.
    """
    from datetime import datetime, timezone
    from app.models.bid import Bid
    from app.models.notification import Notification
    
    now = datetime.now(timezone.utc)
    
    # Get all ended auctions (both active and ended status)
    # We check both because an auction might have been marked ended without notifications being sent
    ended_auctions = (
        db.query(Auction)
        .filter(Auction.end_time <= now)
        .filter(or_(Auction.status == "active", Auction.status == "ended"))
        .all()
    )
    
    for auction in ended_auctions:
        # Get all bids for this auction first
        bids = BidRepository.get_all_for_auction(db, auction.id)
        
        if not bids:
            # No bids on this auction, mark as ended
            auction.status = "ended"
            db.commit()
            continue
        
        # Find the winning bid (highest bid)
        winning_bid = max(bids, key=lambda b: b.amount)
        winner_id = winning_bid.bidder_id
        
        # Check if winner notification has already been sent (this is the critical check)
        # If winner was notified, we assume all notifications were sent successfully
        winner_notification_exists = (
            db.query(Notification)
            .filter(Notification.related_auction_id == auction.id)
            .filter(Notification.type == "bid_won")
            .filter(Notification.user_id == winner_id)
            .first()
        )
        
        # Skip if winner notification already exists
        if winner_notification_exists:
            # Make sure auction status is updated even if notifications were sent before
            if auction.status != "ended":
                auction.status = "ended"
                db.commit()
            continue
        
        # Get all unique bidders (excluding the winner)
        all_bidder_ids = list(set(bid.bidder_id for bid in bids))
        loser_ids = [bidder_id for bidder_id in all_bidder_ids if bidder_id != winner_id]
        
        try:
            # Send win notification to winner first (most important)
            winner_notification = NotificationCreate(
                user_id=winner_id,
                message=f"Congratulations! You won the auction '{auction.title}' with a bid of ${winning_bid.amount:.2f}.",
                type="bid_won",
                related_auction_id=auction.id,
            )
            NotificationRepository.create(db, winner_notification)
            
            # Send lose notifications to all other bidders
            for loser_id in loser_ids:
                loser_notification = NotificationCreate(
                    user_id=loser_id,
                    message=f"The auction '{auction.title}' has ended. You were outbid. Winning bid: ${winning_bid.amount:.2f}.",
                    type="bid_lost",
                    related_auction_id=auction.id,
                )
                NotificationRepository.create(db, loser_notification)
            
            # Mark auction as ended
            auction.status = "ended"
            db.commit()
            
            print(f"Sent win/lose notifications for auction {auction.id} (winner: {winner_id}, losers: {loser_ids})")
        except Exception as e:
            print(f"Error sending notifications for auction {auction.id}: {e}")
            import traceback
            traceback.print_exc()
            db.rollback()

def create_auction(db: Session, auction: AuctionCreate, seller_id: int) -> Auction:
    return AuctionRepository.create(db, auction, seller_id)

def get_auction(db: Session, auction_id: int, user_id: int | None = None) -> Auction:
    auc = AuctionRepository.get_by_id(db, auction_id)
    if not auc:
        raise ValueError("Auction not found.")
    # Process ended auctions to ensure notifications are sent
    process_ended_auctions_notifications(db)
    # Owner check if you want owner-only retrieval:
    # if user_id is not None and auc.seller_id != user_id: raise ValueError("Access denied.")
    return auc

def get_auctions(db: Session, seller_id: int) -> list[Auction]:
    # Owner’s list only
    return AuctionRepository.get_all(db, seller_id=seller_id)

def get_auctions_by_category(db: Session, category_id: int) -> list[Auction]:
    # Public listing by category
    return AuctionRepository.get_all_by_category(db, category_id)

def get_all_active_auctions(db: Session) -> list[Auction]:
    """Get all active (non-expired) auctions. Public endpoint."""
    # Process ended auctions to ensure notifications are sent
    process_ended_auctions_notifications(db)
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc)
    return AuctionRepository.get_all_active(db, now)

def search_auctions(db: Session, search_term: str) -> list[Auction]:
    """Search auctions by title. Public endpoint."""
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc)
    return AuctionRepository.search_by_title(db, search_term, now)

def update_auction(db: Session, auction_id: int, data: AuctionUpdate, seller_id: int) -> Auction:
    auc = AuctionRepository.get_by_id(db, auction_id)
    if not auc or auc.seller_id != seller_id:
        raise ValueError("Auction not found or access denied.")
    if data.title is not None:
        auc.title = data.title
    if data.description is not None:
        auc.description = data.description
    if data.location is not None:
        auc.location = data.location
    if data.end_time is not None:
        auc.end_time = data.end_time
    if data.images is not None:
        auc.images = data.images
    if hasattr(data, "reserve_price") and data.reserve_price is not None:
        auc.reserve_price = data.reserve_price
    if hasattr(data, "status") and data.status is not None:
        auc.status = data.status
    return AuctionRepository.update(db, auc)

def get_won_auctions(db: Session, user_id: int) -> list[Auction]:
    """Get all auctions won by a user."""
    # Process ended auctions before returning won auctions
    process_ended_auctions_notifications(db)
    return AuctionRepository.get_won_auctions(db, user_id)

def get_lost_auctions(db: Session, user_id: int) -> list[Auction]:
    """Get all auctions where the user bid but did not win."""
    # Process ended auctions before returning lost auctions
    process_ended_auctions_notifications(db)
    return AuctionRepository.get_lost_auctions(db, user_id)

def delete_auction(db: Session, auction_id: int, seller_id: int, user_role: str = "user") -> None:
    """
    Delete an auction. Only the seller or an admin can delete.
    
    Args:
        db: Database session
        auction_id: ID of the auction to delete
        seller_id: ID of the user attempting to delete
        user_role: Role of the user attempting to delete ("user" or "admin")
    """
    auc = AuctionRepository.get_by_id(db, auction_id)
    if not auc:
        raise ValueError("Auction not found.")
    
    # Allow deletion if user is the seller OR if user is an admin
    if auc.seller_id != seller_id and user_role != "admin":
        raise ValueError("Auction not found or access denied.")
    
    # Get all bids for this auction
    bids = BidRepository.get_all_for_auction(db, auction_id)
    
    # Get unique bidder IDs (excluding the seller)
    unique_bidder_ids = list(set(bid.bidder_id for bid in bids if bid.bidder_id != seller_id))
    
    # Delete all bids for this auction
    for bid in bids:
        BidRepository.delete(db, bid)
    
    # Create notifications for all bidders
    cancelled_by = "an administrator" if user_role == "admin" else "the seller"
    for bidder_id in unique_bidder_ids:
        notification = NotificationCreate(
            user_id=bidder_id,
            message=f"The auction '{auc.title}' has been cancelled by {cancelled_by}.",
            type="auction_cancelled",
            related_auction_id=auction_id,
        )
        NotificationRepository.create(db, notification)
    
    # Clear related_auction_id from all notifications referencing this auction
    # This must be done before deleting the auction to avoid foreign key violations
    NotificationRepository.clear_related_auction_id(db, auction_id)
    
    # Delete the auction
    AuctionRepository.delete(db, auc)

