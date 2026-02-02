"""Tests for rating service."""

import pytest
from sqlalchemy.orm import Session

from app.models.rating import Rating
from app.models.user import User
from app.schemas.rating import RatingCreate
from app.services import rating as rating_service
from app.core.auth import get_password_hash


def test_create_rating(db_session: Session, seed_user_and_category: tuple[User, None]) -> None:
    """Test creating a rating."""
    rater, _ = seed_user_and_category
    
    rated_user = User(
        name="Rated User",
        email="rated@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    db_session.add(rated_user)
    db_session.commit()
    db_session.refresh(rated_user)
    
    rating_data = RatingCreate(
        rated_user_id=rated_user.id,
        rating=5,
        comment="Great seller!",
    )
    rating = rating_service.create_rating(db_session, rating_data, rater.id)
    assert isinstance(rating, Rating)
    assert rating.rating == 5
    assert rating.rater_id == rater.id
    assert rating.rated_user_id == rated_user.id


def test_get_rating(db_session: Session, seed_user_and_category: tuple[User, None]) -> None:
    """Test getting a rating by ID."""
    rater, _ = seed_user_and_category
    
    rated_user = User(
        name="Rated User",
        email="rated@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    db_session.add(rated_user)
    db_session.commit()
    db_session.refresh(rated_user)
    
    rating_data = RatingCreate(rated_user_id=rated_user.id, rating=4, comment="Good")
    created = rating_service.create_rating(db_session, rating_data, rater.id)
    
    retrieved = rating_service.get_rating(db_session, created.id, rater.id)
    assert retrieved.id == created.id
    assert retrieved.rating == 4


def test_get_rating_access_denied(
    db_session: Session, seed_user_and_category: tuple[User, None]
) -> None:
    """Test getting rating with wrong user ID."""
    rater1, _ = seed_user_and_category
    
    rater2 = User(
        name="Rater 2",
        email="rater2@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    rated_user = User(
        name="Rated User",
        email="rated@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    db_session.add(rater2)
    db_session.add(rated_user)
    db_session.commit()
    db_session.refresh(rater2)
    db_session.refresh(rated_user)
    
    rating_data = RatingCreate(rated_user_id=rated_user.id, rating=5)
    created = rating_service.create_rating(db_session, rating_data, rater1.id)
    
    with pytest.raises(ValueError, match="access denied"):
        rating_service.get_rating(db_session, created.id, rater2.id)


def test_get_ratings_for_user(db_session: Session, seed_user_and_category: tuple[User, None]) -> None:
    """Test getting all ratings for a user."""
    rater1, _ = seed_user_and_category
    
    rater2 = User(
        name="Rater 2",
        email="rater2@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    rated_user = User(
        name="Rated User",
        email="rated@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    db_session.add(rater2)
    db_session.add(rated_user)
    db_session.commit()
    db_session.refresh(rater2)
    db_session.refresh(rated_user)
    
    rating_service.create_rating(
        db_session, RatingCreate(rated_user_id=rated_user.id, rating=5), rater1.id
    )
    rating_service.create_rating(
        db_session, RatingCreate(rated_user_id=rated_user.id, rating=4), rater2.id
    )
    
    ratings = rating_service.get_ratings_for_user(db_session, rated_user.id)
    assert len(ratings) >= 2


def test_update_rating_comment(
    db_session: Session, seed_user_and_category: tuple[User, None]
) -> None:
    """Test updating rating comment."""
    rater, _ = seed_user_and_category
    
    rated_user = User(
        name="Rated User",
        email="rated@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    db_session.add(rated_user)
    db_session.commit()
    db_session.refresh(rated_user)
    
    rating_data = RatingCreate(rated_user_id=rated_user.id, rating=5, comment="Original")
    created = rating_service.create_rating(db_session, rating_data, rater.id)
    
    updated = rating_service.update_rating_comment(db_session, created.id, rater.id, "Updated")
    assert updated.comment == "Updated"


def test_delete_rating(db_session: Session, seed_user_and_category: tuple[User, None]) -> None:
    """Test deleting a rating."""
    rater, _ = seed_user_and_category
    
    rated_user = User(
        name="Rated User",
        email="rated@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    db_session.add(rated_user)
    db_session.commit()
    db_session.refresh(rated_user)
    
    rating_data = RatingCreate(rated_user_id=rated_user.id, rating=5)
    created = rating_service.create_rating(db_session, rating_data, rater.id)
    
    rating_service.delete_rating(db_session, created.id, rater.id)
    
    # Verify rating is deleted
    with pytest.raises(ValueError, match="not found"):
        rating_service.get_rating(db_session, created.id, rater.id)

