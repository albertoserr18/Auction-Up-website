"""Rating repository.

This module provides data access layer for rating operations.
"""

from sqlalchemy.orm import Session, joinedload
from sqlalchemy import desc

from app.models.rating import Rating
from app.models.user import User
from app.schemas.rating import RatingCreate


class RatingRepository:
    """Repository for rating data access."""

    @staticmethod
    def get_by_id(db: Session, rating_id: int) -> Rating | None:
        """
        Get rating by ID.
        """
        return db.query(Rating).filter(Rating.id == rating_id).first()

    @staticmethod
    def create(
        db: Session,
        rating: RatingCreate,
        *,
        rater_id: int,
        rated_user_id: int,
    ) -> Rating:
        """
        Create a new rating.

        Args:
            db: Database session
            rating: Rating creation payload (rating, comment)
            rater_user_id: ID of the user giving the rating
            rated_user_id: ID of the user being rated
        """
        db_rating = Rating(
            rater_id=rater_id,
            rated_user_id=rated_user_id,
            rating=rating.rating,
            comment=rating.comment,
        )
        db.add(db_rating)
        db.commit()
        db.refresh(db_rating)
        return db_rating

    @staticmethod
    def update(db: Session, db_rating: Rating) -> Rating:
        """
        Update rating (mutate db_rating before calling).
        """
        db.commit()
        db.refresh(db_rating)
        return db_rating

    @staticmethod
    def delete(db: Session, db_rating: Rating) -> None:
        """
        Delete rating.
        """
        db.delete(db_rating)
        db.commit()

    @staticmethod
    def get_all_for_rated_user(db: Session, user_id: int) -> list[Rating]:
        """
        Get all ratings received by a user.
        Eagerly loads the rater relationship for serialization.
        Orders by created_at descending (newest first).
        """
        return (
            db.query(Rating)
            .options(joinedload(Rating.rater))
            .filter(Rating.rated_user_id == user_id)
            .order_by(desc(Rating.created_at))
            .all()
        )

    @staticmethod
    def get_all_by_rater(db: Session, user_id: int) -> list[Rating]:
        """
        Get all ratings submitted by a user.
        """
        return db.query(Rating).filter(Rating.rater_id == user_id).all()

    @staticmethod
    def get_by_rater_and_rated_user(
        db: Session, rater_id: int, rated_user_id: int
    ) -> Rating | None:
        """
        Get a rating by rater and rated user IDs.
        Returns the existing rating if one exists, None otherwise.
        """
        return (
            db.query(Rating)
            .filter(
                Rating.rater_id == rater_id,
                Rating.rated_user_id == rated_user_id,
            )
            .first()
        )
