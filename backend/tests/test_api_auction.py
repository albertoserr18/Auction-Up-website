from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.category import Category


def test_create_list_update_delete_auction(client: TestClient, db_session: Session, auth_header: dict[str, str], seed_user_and_category: tuple[User, Category]) -> None:
    _, category = seed_user_and_category

    payload = {
        "title": "Gaming Console",
        "description": "Mint condition.",
        "category_id": category.id,
        "starting_bid": 200.0,
        "reserve_price": 250.0,
        "end_time": (datetime.now(timezone.utc) + timedelta(days=3)).isoformat(),
        "images": ["https://example.com/console.jpg"],
    }
    r = client.post("/api/auctions/", json=payload, headers=auth_header)
    assert r.status_code == 200
    created = r.json()
    auction_id = created["id"]

    r = client.get("/api/auctions/", headers=auth_header)
    assert r.status_code == 200
    items = r.json()
    assert any(a["id"] == auction_id for a in items)

    r = client.get(f"/api/auctions/{auction_id}", headers=auth_header)
    assert r.status_code == 200

    r = client.put(
        f"/api/auctions/{auction_id}",
        json={"title": "Gaming Console Pro"},
        headers=auth_header,
    )
    assert r.status_code == 200
    assert r.json()["title"] == "Gaming Console Pro"

    r = client.delete(f"/api/auctions/{auction_id}", headers=auth_header)
    assert r.status_code == 200


