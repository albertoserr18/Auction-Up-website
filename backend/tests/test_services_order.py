"""Tests for order service."""

import pytest
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.models.auction import Auction
from app.models.order import Order
from app.models.user import User
from app.models.category import Category
from app.schemas.order import OrderCreate
from app.services import order as order_service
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


def test_create_order(
    db_session: Session, seed_user_and_category: tuple[User, Category]
) -> None:
    """Test creating an order."""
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
    
    order_data = OrderCreate(auction_id=auction.id)
    order = order_service.create_order(db_session, order_data, buyer.id, 200.0)
    assert isinstance(order, Order)
    assert order.buyer_id == buyer.id
    assert order.auction_id == auction.id


def test_get_order(
    db_session: Session, seed_user_and_category: tuple[User, Category]
) -> None:
    """Test getting an order by ID."""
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
    
    order_data = OrderCreate(auction_id=auction.id)
    created = order_service.create_order(db_session, order_data, buyer.id, 200.0)
    
    retrieved = order_service.get_order(db_session, created.id, buyer.id)
    assert retrieved.id == created.id


def test_get_order_access_denied(
    db_session: Session, seed_user_and_category: tuple[User, Category]
) -> None:
    """Test getting order with wrong user ID."""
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
    
    order_data = OrderCreate(auction_id=auction.id)
    created = order_service.create_order(db_session, order_data, buyer1.id, 200.0)
    
    with pytest.raises(ValueError, match="access denied"):
        order_service.get_order(db_session, created.id, buyer2.id)


def test_get_orders_for_buyer(
    db_session: Session, seed_user_and_category: tuple[User, Category]
) -> None:
    """Test getting all orders for a buyer."""
    seller, category = seed_user_and_category
    auction1 = _create_test_auction(db_session, seller, category)
    
    # Create second auction with different title
    auction_data2 = AuctionCreate(
        title="Test Auction 2",
        description="Test Description 2",
        category_id=category.id,
        starting_bid=100.0,
        reserve_price=150.0,
        end_time=datetime.now(timezone.utc) + timedelta(days=7),
        images=[],
    )
    auction2 = auction_service.create_auction(db_session, auction_data2, seller.id)
    
    buyer = User(
        name="Buyer",
        email="buyer@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    db_session.add(buyer)
    db_session.commit()
    db_session.refresh(buyer)
    
    order_service.create_order(db_session, OrderCreate(auction_id=auction1.id), buyer.id, 200.0)
    order_service.create_order(db_session, OrderCreate(auction_id=auction2.id), buyer.id, 250.0)
    
    orders = order_service.get_orders_for_buyer(db_session, buyer.id, buyer.id)
    assert len(orders) >= 2


def test_update_order_status(
    db_session: Session, seed_user_and_category: tuple[User, Category]
) -> None:
    """Test updating order status."""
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
    
    order_data = OrderCreate(auction_id=auction.id)
    created = order_service.create_order(db_session, order_data, buyer.id, 200.0)
    
    updated = order_service.update_order_status(
        db_session, created.id, buyer.id, payment_status="paid", delivery_status="shipped"
    )
    assert updated.payment_status == "paid"
    assert updated.delivery_status == "shipped"


def test_delete_order(
    db_session: Session, seed_user_and_category: tuple[User, Category]
) -> None:
    """Test deleting an order."""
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
    
    order_data = OrderCreate(auction_id=auction.id)
    created = order_service.create_order(db_session, order_data, buyer.id, 200.0)
    
    order_service.delete_order(db_session, created.id, buyer.id)
    
    # Verify order is deleted
    with pytest.raises(ValueError, match="not found"):
        order_service.get_order(db_session, created.id, buyer.id)

