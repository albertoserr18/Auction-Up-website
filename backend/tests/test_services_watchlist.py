"""Tests for watchlist service."""

import pytest
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.models.auction import Auction
from app.models.user import User
from app.models.category import Category
from app.models.watchlist import Watchlist
from app.schemas.watchlist import WatchlistCreate
from app.services import watchlist as watchlist_service
from app.services import auction as auction_service
from app.schemas.auction import AuctionCreate
from app.core.auth import get_password_hash
from datetime import datetime, timedelta, timezone


def _create_test_auction(db: Session, seller: User, category: Category) -> Auction:
    """Helper to create a test auction."""
    auction_data = AuctionCreate(
        title="Test Auction",
        description="Test Description",
        category_id=category.id,
        starting_bid=100.0,
        reserve_price=150.0,
        end_time=datetime.now(timezone.utc) + timedelta(days=7),
        images=[],
    )
    return auction_service.create_auction(db, auction_data, seller.id)


def test_add_watchlist(
    db_session: Session, seed_user_and_category: tuple[User, Category]
) -> None:
    """Test adding an auction to watchlist."""
    user, category = seed_user_and_category
    auction = _create_test_auction(db_session, user, category)
    
    watchlist_data = WatchlistCreate(auction_id=auction.id)
    watchlist_item = watchlist_service.add_watchlist(db_session, watchlist_data, user.id)
    assert isinstance(watchlist_item, Watchlist)
    assert watchlist_item.user_id == user.id
    assert watchlist_item.auction_id == auction.id


def test_add_watchlist_duplicate(
    db_session: Session, seed_user_and_category: tuple[User, Category]
) -> None:
    """Test adding duplicate watchlist item returns existing."""
    user, category = seed_user_and_category
    auction = _create_test_auction(db_session, user, category)
    
    watchlist_data = WatchlistCreate(auction_id=auction.id)
    first = watchlist_service.add_watchlist(db_session, watchlist_data, user.id)
    second = watchlist_service.add_watchlist(db_session, watchlist_data, user.id)
    
    # Watchlist uses composite primary key (user_id, auction_id), so same object
    assert first.user_id == second.user_id
    assert first.auction_id == second.auction_id


def test_get_watchlist_for_user(
    db_session: Session, seed_user_and_category: tuple[User, Category]
) -> None:
    """Test getting watchlist for a user."""
    user, category = seed_user_and_category
    auction1 = _create_test_auction(db_session, user, category)
    
    # Create second auction with different title
    from datetime import datetime, timedelta, timezone
    auction_data2 = AuctionCreate(
        title="Test Auction 2",
        description="Test Description 2",
        category_id=category.id,
        starting_bid=100.0,
        reserve_price=150.0,
        end_time=datetime.now(timezone.utc) + timedelta(days=7),
        images=[],
    )
    auction2 = auction_service.create_auction(db_session, auction_data2, user.id)
    
    watchlist_service.add_watchlist(db_session, WatchlistCreate(auction_id=auction1.id), user.id)
    watchlist_service.add_watchlist(db_session, WatchlistCreate(auction_id=auction2.id), user.id)
    
    watchlist = watchlist_service.get_watchlist_for_user(db_session, user.id)
    assert len(watchlist) >= 2


def test_get_watchlist_item(
    db_session: Session, seed_user_and_category: tuple[User, Category]
) -> None:
    """Test getting a specific watchlist item."""
    user, category = seed_user_and_category
    auction = _create_test_auction(db_session, user, category)
    
    watchlist_data = WatchlistCreate(auction_id=auction.id)
    created = watchlist_service.add_watchlist(db_session, watchlist_data, user.id)
    
    retrieved = watchlist_service.get_watchlist_item(db_session, auction.id, user.id)
    assert retrieved.user_id == created.user_id
    assert retrieved.auction_id == created.auction_id


def test_get_watchlist_item_not_found(
    db_session: Session, seed_user_and_category: tuple[User, Category]
) -> None:
    """Test getting non-existent watchlist item."""
    user, category = seed_user_and_category
    auction = _create_test_auction(db_session, user, category)
    
    with pytest.raises(ValueError, match="not found"):
        watchlist_service.get_watchlist_item(db_session, auction.id, user.id)


def test_remove_watchlist(
    db_session: Session, seed_user_and_category: tuple[User, Category]
) -> None:
    """Test removing an item from watchlist."""
    user, category = seed_user_and_category
    auction = _create_test_auction(db_session, user, category)
    
    watchlist_data = WatchlistCreate(auction_id=auction.id)
    watchlist_service.add_watchlist(db_session, watchlist_data, user.id)
    
    watchlist_service.remove_watchlist(db_session, auction.id, user.id)
    
    # Verify item is removed
    with pytest.raises(ValueError, match="not found"):
        watchlist_service.get_watchlist_item(db_session, auction.id, user.id)

