from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy.orm import Session

from app.models.auction import Auction as AuctionModel
from app.models.user import User
from app.models.category import Category
from app.schemas.auction import AuctionCreate, AuctionUpdate
from app.services import auction as auction_service


def _new_auction_create(category_id: int) -> AuctionCreate:
    return AuctionCreate(
        title="Vintage Camera",
        description="A classic film camera.",
        category_id=category_id,
        starting_bid=100.0,
        reserve_price=150.0,
        end_time=datetime.now(timezone.utc) + timedelta(days=7),
        images=["https://example.com/cam1.jpg"],
    )


def test_create_auction_and_prevent_duplicate(db_session: Session, seed_user_and_category: tuple[User, Category]) -> None:
    user, category = seed_user_and_category
    created = auction_service.create_auction(db_session, _new_auction_create(category.id), seller_id=user.id)
    assert isinstance(created, AuctionModel)
    assert created.title == "Vintage Camera"

    with pytest.raises(ValueError):
        auction_service.create_auction(db_session, _new_auction_create(category.id), seller_id=user.id)


def test_get_auction_and_not_found(db_session: Session, seed_user_and_category: tuple[User, Category]) -> None:
    user, category = seed_user_and_category
    created = auction_service.create_auction(db_session, _new_auction_create(category.id), seller_id=user.id)
    got = auction_service.get_auction(db_session, created.id, user_id=user.id)
    assert got.id == created.id

    with pytest.raises(ValueError):
        auction_service.get_auction(db_session, auction_id=9999, user_id=user.id)


def test_update_auction_owner_and_duplicate_title_check(db_session: Session, seed_user_and_category: tuple[User, Category]) -> None:
    user, category = seed_user_and_category
    a1 = auction_service.create_auction(db_session, _new_auction_create(category.id), seller_id=user.id)
    a2 = auction_service.create_auction(
        db_session,
        AuctionCreate(
            title="Old Phone",
            description="A retro phone",
            category_id=category.id,
            starting_bid=50.0,
            reserve_price=70.0,
            end_time=datetime.now(timezone.utc) + timedelta(days=5),
            images=[],
        ),
        seller_id=user.id,
    )

    updated = auction_service.update_auction(
        db_session,
        auction_id=a1.id,
        data=AuctionUpdate(title="Vintage Camera MkII"),
        seller_id=user.id,
    )
    assert updated.title == "Vintage Camera MkII"

    with pytest.raises(ValueError):
        auction_service.update_auction(
            db_session,
            auction_id=a1.id,
            data=AuctionUpdate(title=a2.title),
            seller_id=user.id,
        )


def test_delete_auction_owner_enforced(db_session: Session, seed_user_and_category: tuple[User, Category]) -> None:
    user, category = seed_user_and_category
    created = auction_service.create_auction(db_session, _new_auction_create(category.id), seller_id=user.id)

    with pytest.raises(ValueError):
        auction_service.delete_auction(db_session, created.id, seller_id=user.id + 1)

    auction_service.delete_auction(db_session, created.id, seller_id=user.id)
    with pytest.raises(ValueError):
        auction_service.get_auction(db_session, created.id, user_id=user.id)


