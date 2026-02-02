"""Watchlist repository.

This module provides data access layer for watchlist operations.
"""

from sqlalchemy.orm import Session

from app.models.watchlist import Watchlist
from app.schemas.watchlist import WatchlistCreate


class WatchlistRepository:
    """Repository for watchlist data access."""

    @staticmethod
    def get_by_user_and_auction(db: Session, user_id: int, auction_id: int) -> Watchlist | None:
        """
        Get watchlist entry by user and auction.
        (Composite key lookup)
        """
        return (
            db.query(Watchlist)
            .filter(
                Watchlist.user_id == user_id,
                Watchlist.auction_id == auction_id
            )
            .first()
        )

    @staticmethod
    def create(db: Session, watchlist: WatchlistCreate, user_id: int) -> Watchlist:
        """
        Create a new watchlist entry.
        """
        db_watchlist = Watchlist(
            user_id=user_id,
            auction_id=watchlist.auction_id,
        )
        db.add(db_watchlist)
        db.commit()
        db.refresh(db_watchlist)
        return db_watchlist

    @staticmethod
    def delete(db: Session, db_watchlist: Watchlist) -> None:
        """
        Delete watchlist entry.
        """
        db.delete(db_watchlist)
        db.commit()

    @staticmethod
    def get_all_for_user(db: Session, user_id: int) -> list[Watchlist]:
        """
        Get all watchlist entries for a user.
        """
        return (
            db.query(Watchlist)
            .filter(Watchlist.user_id == user_id)
            .all()
        )
