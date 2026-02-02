"""Tests for bid API routes."""

from datetime import datetime, timedelta, timezone
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.category import Category
from app.services import auction as auction_service
from app.schemas.auction import AuctionCreate
from app.core.auth import get_password_hash


def _create_test_auction_for_bid(
    client: TestClient, db_session: Session, auth_header: dict[str, str], category: Category
) -> dict:
    """Helper to create an auction for bid testing."""
    payload = {
        "title": "Auction for Bidding",
        "description": "Test auction",
        "category_id": category.id,
        "starting_bid": 100.0,
        "reserve_price": 150.0,
        "end_time": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
        "images": [],
    }
    response = client.post("/api/auctions/", json=payload, headers=auth_header)
    return response.json()


def test_place_bid(
    client: TestClient,
    db_session: Session,
    auth_header: dict[str, str],
    seed_user_and_category: tuple[User, Category],
) -> None:
    """Test placing a bid."""
    _, category = seed_user_and_category
    auction = _create_test_auction_for_bid(client, db_session, auth_header, category)
    
    payload = {"amount": 200.0}
    response = client.post(f"/api/bid/auction/{auction['id']}", json=payload, headers=auth_header)
    assert response.status_code == 200
    data = response.json()
    assert data["amount"] == 200.0
    assert data["auction_id"] == auction["id"]


def test_get_bids_for_auction(
    client: TestClient,
    db_session: Session,
    auth_header: dict[str, str],
    seed_user_and_category: tuple[User, Category],
) -> None:
    """Test getting all bids for an auction."""
    _, category = seed_user_and_category
    auction = _create_test_auction_for_bid(client, db_session, auth_header, category)
    
    # Place a bid
    payload = {"amount": 200.0}
    client.post(f"/api/bid/auction/{auction['id']}", json=payload, headers=auth_header)
    
    # Get bids
    response = client.get(f"/api/bid/auction/{auction['id']}")
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) >= 1


def test_get_highest_bid_for_auction(
    client: TestClient,
    db_session: Session,
    auth_header: dict[str, str],
    seed_user_and_category: tuple[User, Category],
) -> None:
    """Test getting the highest bid for an auction."""
    _, category = seed_user_and_category
    auction = _create_test_auction_for_bid(client, db_session, auth_header, category)
    
    # Place multiple bids
    client.post(f"/api/bid/auction/{auction['id']}", json={"amount": 200.0}, headers=auth_header)
    client.post(f"/api/bid/auction/{auction['id']}", json={"amount": 300.0}, headers=auth_header)
    
    # Get highest bid
    response = client.get(f"/api/bid/auction/{auction['id']}/highest")
    assert response.status_code == 200
    data = response.json()
    assert data["amount"] == 300.0

