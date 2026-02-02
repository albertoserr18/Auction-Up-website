from sqlalchemy.orm import Session
from app.models.bid import Bid
from app.repository.bid import BidRepository
from app.schemas.bid import BidCreate

def create_bid(db: Session, bid: BidCreate, user_id: int, auction_id: int) -> Bid:
    # Ownership: user creates bid as themselves only
    return BidRepository.create(db, bid, user_id, auction_id)

def get_bid(db: Session, bid_id: int, user_id: int) -> Bid:
    b = BidRepository.get_by_id(db, bid_id)
    if not b or b.bidder_id != user_id:  # type: ignore[union-attr]
        raise ValueError("Bid not found or access denied.")
    return b

def get_bids_for_auction(db: Session, auction_id: int, requester_id: int | None = None) -> list[Bid]:
    # Usually public to view; add restriction if needed
    return BidRepository.get_all_for_auction(db, auction_id)

def get_latest_bid_for_auction(db: Session, auction_id: int) -> Bid | None:
    return BidRepository.get_latest_for_auction(db, auction_id)

def delete_bid(db: Session, bid_id: int, user_id: int) -> None:
    b = BidRepository.get_by_id(db, bid_id)
    if not b or b.bidder_id != user_id:  # type: ignore[union-attr]
        raise ValueError("Bid not found or access denied.")
    BidRepository.delete(db, b)
