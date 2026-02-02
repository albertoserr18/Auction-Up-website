
from sqlalchemy.orm import Session

from app.models.watchlist import Watchlist
from app.repository.watchlist import WatchlistRepository
from app.schemas.watchlist import WatchlistCreate


def add_watchlist(db: Session, data: WatchlistCreate, user_id: int) -> Watchlist:
    """
    Add an auction to the user's watchlist.

    Args:
        db: Database session
        data: Watchlist creation data (auction_id)
        user_id: ID of the user adding the item

    Returns:
        Watchlist: Created (or existing) watchlist entry
    """
    existing = WatchlistRepository.get_by_user_and_auction(db, user_id, data.auction_id)
    if existing:
        return existing  # already on watchlist
    return WatchlistRepository.create(db, data, user_id)


def get_watchlist_for_user(db: Session, user_id: int) -> list[Watchlist]:
    """
    Get all watchlist entries for a user.

    Args:
        db: Database session
        user_id: ID of the user

    Returns:
        list[Watchlist]: List of watchlist entries
    """
    return WatchlistRepository.get_all_for_user(db, user_id)


def get_watchlist_item(db: Session, auction_id: int, user_id: int) -> Watchlist:
    """
    Get a single watchlist entry by auction for a user.

    Args:
        db: Database session
        auction_id: ID of the auction being watched
        user_id: ID of the user

    Returns:
        Watchlist: Retrieved watchlist entry
    """
    entry = WatchlistRepository.get_by_user_and_auction(db, user_id, auction_id)
    if not entry:
        raise ValueError("Watchlist entry not found or access denied.")
    return entry


def remove_watchlist(db: Session, auction_id: int, user_id: int) -> None:
    """
    Remove an auction from the user's watchlist.

    Args:
        db: Database session
        auction_id: ID of the auction to remove
        user_id: ID of the user

    Returns:
        None
    """
    entry = WatchlistRepository.get_by_user_and_auction(db, user_id, auction_id)
    if not entry:
        raise ValueError("Watchlist entry not found or access denied.")
    WatchlistRepository.delete(db, entry)
