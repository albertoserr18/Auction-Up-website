"""Bid repository.

This module provides data access layer for bid operations.
"""

from sqlalchemy.orm import Session

from app.models.bid import Bid
from app.schemas.bid import BidBase


class BidRepository:
    """Repository for bid data access."""

    @staticmethod
    def get_latest_for_auction(db: Session, auction_id: int) -> Bid | None:
        """
        Get the latest bid for an auction.

        Args:
            db: Database session
            auction_id: Auction ID

        Returns:
            Bid | None: Latest bid if found, None otherwise
        """
        return (
            db.query(Bid)
            .filter(Bid.auction_id == auction_id)
            .order_by(Bid.created_at.desc())
            .first()
        )

    @staticmethod
    def get_by_id(db: Session, bid_id: int) -> Bid | None:
        """
        Get bid by ID.

        Args:
            db: Database session
            bid_id: Bid ID

        Returns:
            Bid | None: Bid if found, None otherwise
        """
        return db.query(Bid).filter(Bid.id == bid_id).first()

    @staticmethod
    def create(db: Session, bid: BidBase, user_id: int, auction_id: int) -> Bid:
        """
        Create a new bid.

        Args:
            db: Database session
            bid: Bid creation payload

        Returns:
            Bid: Created bid
        """
        db_bid = Bid(
            auction_id=auction_id,
            bidder_id=user_id,
            amount=bid.amount,
        )

        db.add(db_bid)
        db.commit()
        db.refresh(db_bid)
        return db_bid

    @staticmethod
    def update(db: Session, db_bid: Bid) -> Bid:
        """
        Update bid.

        Args:
            db: Database session
            db_bid: Bid instance to update

        Returns:
            Bid: Updated bid
        """
        db.commit()
        db.refresh(db_bid)
        return db_bid

    @staticmethod
    def delete(db: Session, db_bid: Bid) -> None:
        """
        Delete bid.

        Args:
            db: Database session
            db_bid: Bid instance to delete
        """
        db.delete(db_bid)
        db.commit()

    @staticmethod
    def get_all_for_auction(db: Session, auction_id: int) -> list[Bid]:
        """
        Get all bids for an auction.

        Args:
            db: Database session
            auction_id: Auction ID

        Returns:
            list[Bid]: List of bids
        """
        return (
            db.query(Bid)
            .filter(Bid.auction_id == auction_id)
            .order_by(Bid.created_at.desc())
            .all()
        )

