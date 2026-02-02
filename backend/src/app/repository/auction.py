"""Auction repository.

This module provides data access layer for auction operations.
"""

from datetime import datetime, timezone
from sqlalchemy.orm import Session
from sqlalchemy import exists, and_

from app.models.auction import Auction
from app.models.bid import Bid
from app.schemas.auction import AuctionCreate


class AuctionRepository:
    """Repository for auction data access."""

    @staticmethod
    def get_by_title(db: Session, title: str, seller_id: int) -> Auction | None:
        """
        Get auction by title for a specific seller.
        """
        return (
            db.query(Auction)
            .filter(Auction.title == title, Auction.seller_id == seller_id)
            .first()
        )

    @staticmethod
    def get_by_id(db: Session, auction_id: int) -> Auction | None:
        """
        Get auction by ID with seller and category relationships.
        """
        from sqlalchemy.orm import joinedload
        return (
            db.query(Auction)
            .options(joinedload(Auction.seller), joinedload(Auction.category))
            .filter(Auction.id == auction_id)
            .first()
        )

    @staticmethod
    def create(db: Session, auction: AuctionCreate, seller_id: int) -> Auction:
        """
        Create a new auction.
        """
        db_auction = Auction(
            title=auction.title,
            description=auction.description,
            location=auction.location,
            seller_id=seller_id,
            category_id=auction.category_id,
            starting_bid=auction.starting_bid,
            current_bid=auction.starting_bid,   # start at opening bid
            reserve_price=auction.reserve_price,
            end_time=auction.end_time,
            status="active",
            images=auction.images,
        )
        # touch timestamps if your model doesn't auto-set on insert
        if hasattr(db_auction, "created_at") and getattr(db_auction, "created_at") is None:
            db_auction.created_at = datetime.now(timezone.utc)
        if hasattr(db_auction, "last_updated_at"):
            db_auction.last_updated_at = datetime.now(timezone.utc)

        db.add(db_auction)
        db.commit()
        db.refresh(db_auction)
        return db_auction

    @staticmethod
    def update(db: Session, db_auction: Auction) -> Auction:
        """
        Persist changes to an existing auction (mutate it first, then call update).
        """
        if hasattr(db_auction, "last_updated_at"):
            db_auction.last_updated_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(db_auction)
        return db_auction

    @staticmethod
    def delete(db: Session, db_auction: Auction) -> None:
        """
        Delete auction.
        """
        db.delete(db_auction)
        db.commit()

    @staticmethod
    def get_all(db: Session, seller_id: int | None = None) -> list[Auction]:
        """
        Get all auctions, optionally filtered by seller.
        """
        q = db.query(Auction)
        if seller_id is not None:
            q = q.filter(Auction.seller_id == seller_id)
        return q.all()

    @staticmethod
    def get_won_auctions(db: Session, user_id: int) -> list[Auction]:
        """
        Get all auctions won by a user.
        An auction is won if:
        - The auction's end_time has passed
        - The user has the highest bid (their bid amount equals the auction's current_bid)
        """
        from sqlalchemy.orm import joinedload
        
        now = datetime.now(timezone.utc)
        
        # Get all ended auctions
        ended_auctions = (
            db.query(Auction)
            .options(joinedload(Auction.seller), joinedload(Auction.category))
            .filter(Auction.end_time <= now)
            .all()
        )
        
        # Filter to only those where the user has the winning bid
        won_auctions = []
        for auction in ended_auctions:
            # Check if user has a bid matching the current_bid (winning bid)
            winning_bid = (
                db.query(Bid)
                .filter(
                    Bid.auction_id == auction.id,
                    Bid.bidder_id == user_id,
                    Bid.amount == auction.current_bid
                )
                .first()
            )
            if winning_bid:
                won_auctions.append(auction)
        
        # Sort by end_time descending
        won_auctions.sort(key=lambda a: a.end_time, reverse=True)
        return won_auctions

    @staticmethod
    def get_lost_auctions(db: Session, user_id: int) -> list[Auction]:
        """
        Get all auctions where the user bid but did not win.
        An auction is lost if:
        - The auction's end_time has passed
        - The user placed at least one bid
        - The user does NOT have the winning bid (their bid amount does not equal the auction's current_bid)
        """
        from sqlalchemy.orm import joinedload
        
        now = datetime.now(timezone.utc)
        
        # Get all ended auctions where the user placed bids
        ended_auctions = (
            db.query(Auction)
            .options(joinedload(Auction.seller), joinedload(Auction.category))
            .filter(Auction.end_time <= now)
            .join(Bid, Bid.auction_id == Auction.id)
            .filter(Bid.bidder_id == user_id)
            .distinct()
            .all()
        )
        
        # Filter to only those where the user did NOT win
        lost_auctions = []
        for auction in ended_auctions:
            # Check if user has a bid matching the current_bid (winning bid)
            winning_bid = (
                db.query(Bid)
                .filter(
                    Bid.auction_id == auction.id,
                    Bid.bidder_id == user_id,
                    Bid.amount == auction.current_bid
                )
                .first()
            )
            # If user doesn't have the winning bid, they lost
            if not winning_bid:
                lost_auctions.append(auction)
        
        # Sort by end_time descending
        lost_auctions.sort(key=lambda a: a.end_time, reverse=True)
        return lost_auctions

    @staticmethod
    def get_all_by_category(db: Session, category_id: int) -> list[Auction]:
        """
        Get all auctions for a category.
        """
        return db.query(Auction).filter(Auction.category_id == category_id).all()

    @staticmethod
    def get_all_active(db: Session, current_time: datetime) -> list[Auction]:
        """
        Get all active (non-expired) auctions.
        """
        return (
            db.query(Auction)
            .filter(Auction.end_time > current_time)
            .filter(Auction.status == "active")
            .all()
        )

    @staticmethod
    def search_by_title(db: Session, search_term: str, current_time: datetime) -> list[Auction]:
        """
        Search auctions by title (case-insensitive partial match).
        Only returns active (non-expired) auctions.
        Uses PostgreSQL's ilike operator for case-insensitive search.
        """
        return (
            db.query(Auction)
            .filter(Auction.title.ilike(f"%{search_term}%"))
            .filter(Auction.end_time > current_time)
            .filter(Auction.status == "active")
            .all()
        )

