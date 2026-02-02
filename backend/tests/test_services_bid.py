"""Tests for bid service."""

import pytest
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.models.auction import Auction
from app.models.bid import Bid
from app.models.user import User
from app.models.category import Category
from app.schemas.bid import BidCreate
from app.services import bid as bid_service
from app.services import auction as auction_service
from app.schemas.auction import AuctionCreate
from app.core.auth import get_password_hash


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


def test_create_bid(db_session: Session, seed_user_and_category: tuple[User, Category]) -> None:
    """Test creating a bid."""
    seller, category = seed_user_and_category
    auction = _create_test_auction(db_session, seller, category)
    
    # Create a buyer
    buyer = User(
        name="Buyer",
        email="buyer@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    db_session.add(buyer)
    db_session.commit()
    db_session.refresh(buyer)
    
    bid_data = BidCreate(amount=200.0)
    bid = bid_service.create_bid(db_session, bid_data, buyer.id, auction.id)
    assert isinstance(bid, Bid)
    assert bid.amount == 200.0
    assert bid.bidder_id == buyer.id
    assert bid.auction_id == auction.id


def test_get_bid(db_session: Session, seed_user_and_category: tuple[User, Category]) -> None:
    """Test getting a bid by ID."""
    seller, category = seed_user_and_category
    auction = _create_test_auction(db_session, seller, category)
    
    buyer = User(
        name="Buyer",
        email="buyer@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    db_session.add(buyer)
    db_session.commit()
    db_session.refresh(buyer)
    
    bid_data = BidCreate(amount=200.0)
    created = bid_service.create_bid(db_session, bid_data, buyer.id, auction.id)
    
    retrieved = bid_service.get_bid(db_session, created.id, buyer.id)
    assert retrieved.id == created.id
    assert retrieved.amount == 200.0


def test_get_bid_access_denied(
    db_session: Session, seed_user_and_category: tuple[User, Category]
) -> None:
    """Test getting bid with wrong user ID."""
    seller, category = seed_user_and_category
    auction = _create_test_auction(db_session, seller, category)
    
    buyer1 = User(
        name="Buyer 1",
        email="buyer1@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    buyer2 = User(
        name="Buyer 2",
        email="buyer2@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    db_session.add(buyer1)
    db_session.add(buyer2)
    db_session.commit()
    db_session.refresh(buyer1)
    db_session.refresh(buyer2)
    
    bid_data = BidCreate(amount=200.0)
    created = bid_service.create_bid(db_session, bid_data, buyer1.id, auction.id)
    
    with pytest.raises(ValueError, match="access denied"):
        bid_service.get_bid(db_session, created.id, buyer2.id)


def test_get_bids_for_auction(
    db_session: Session, seed_user_and_category: tuple[User, Category]
) -> None:
    """Test getting all bids for an auction."""
    seller, category = seed_user_and_category
    auction = _create_test_auction(db_session, seller, category)
    
    buyer = User(
        name="Buyer",
        email="buyer@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    db_session.add(buyer)
    db_session.commit()
    db_session.refresh(buyer)
    
    bid1 = bid_service.create_bid(db_session, BidCreate(amount=200.0), buyer.id, auction.id)
    bid2 = bid_service.create_bid(db_session, BidCreate(amount=250.0), buyer.id, auction.id)
    
    bids = bid_service.get_bids_for_auction(db_session, auction.id, buyer.id)
    assert len(bids) >= 2


def test_get_latest_bid_for_auction(
    db_session: Session, seed_user_and_category: tuple[User, Category]
) -> None:
    """Test getting the latest bid for an auction."""
    seller, category = seed_user_and_category
    auction = _create_test_auction(db_session, seller, category)
    
    buyer = User(
        name="Buyer",
        email="buyer@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    db_session.add(buyer)
    db_session.commit()
    db_session.refresh(buyer)
    
    bid_service.create_bid(db_session, BidCreate(amount=200.0), buyer.id, auction.id)
    latest = bid_service.create_bid(db_session, BidCreate(amount=300.0), buyer.id, auction.id)
    
    retrieved = bid_service.get_latest_bid_for_auction(db_session, auction.id)
    assert retrieved is not None
    assert retrieved.amount == 300.0


def test_delete_bid(
    db_session: Session, seed_user_and_category: tuple[User, Category]
) -> None:
    """Test deleting a bid."""
    seller, category = seed_user_and_category
    auction = _create_test_auction(db_session, seller, category)
    
    buyer = User(
        name="Buyer",
        email="buyer@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    db_session.add(buyer)
    db_session.commit()
    db_session.refresh(buyer)
    
    bid_data = BidCreate(amount=200.0)
    created = bid_service.create_bid(db_session, bid_data, buyer.id, auction.id)
    
    bid_service.delete_bid(db_session, created.id, buyer.id)
    
    # Verify bid is deleted
    with pytest.raises(ValueError, match="not found"):
        bid_service.get_bid(db_session, created.id, buyer.id)

