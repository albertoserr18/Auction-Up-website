from sqlalchemy.orm import Session
from app.models.rating import Rating
from app.models.user import User
from app.repository.rating import RatingRepository
from app.schemas.rating import RatingCreate


def _update_user_rating(db: Session, user_id: int) -> None:
    """Calculate and update the average rating for a user."""
    ratings = RatingRepository.get_all_for_rated_user(db, user_id)
    if ratings:
        average = sum(r.rating for r in ratings) / len(ratings)
        user = db.query(User).filter(User.id == user_id).first()
        if user:
            user.rating = round(average, 2)  # type: ignore[attr-defined]
            db.commit()
    else:
        # No ratings, set to 0
        user = db.query(User).filter(User.id == user_id).first()
        if user:
            user.rating = 0.0  # type: ignore[attr-defined]
            db.commit()


def create_rating(db: Session, rating: RatingCreate, rater_user_id: int) -> Rating:
    """
    Create or update a rating.
    If a rating already exists from this rater to this rated_user, update it.
    Otherwise, create a new rating.
    """
    # Check if a rating already exists from this rater to this rated_user
    existing_rating = RatingRepository.get_by_rater_and_rated_user(
        db, rater_user_id, rating.rated_user_id
    )
    
    if existing_rating:
        # Update existing rating
        existing_rating.rating = rating.rating  # type: ignore[attr-defined]
        existing_rating.comment = rating.comment  # type: ignore[attr-defined]
        updated_rating = RatingRepository.update(db, existing_rating)
        # Update the rated user's average rating
        _update_user_rating(db, rating.rated_user_id)
        return updated_rating
    else:
        # Create new rating
        created_rating = RatingRepository.create(
            db,
            rating,
            rater_id=rater_user_id,
            rated_user_id=rating.rated_user_id,
        )
        # Update the rated user's average rating
        _update_user_rating(db, rating.rated_user_id)
        return created_rating


def get_rating(db: Session, rating_id: int, requester_id: int) -> Rating:
    r = RatingRepository.get_by_id(db, rating_id)
    if not r or r.rater_id != requester_id:  # type: ignore[union-attr]
        raise ValueError("Rating not found or access denied.")
    return r


def get_ratings_for_user(db: Session, rated_user_id: int) -> list[Rating]:
    # Public to view ratings received by a user
    return RatingRepository.get_all_for_rated_user(db, rated_user_id)


def get_ratings_by_rater(db: Session, rater_user_id: int, requester_id: int) -> list[Rating]:
    if rater_user_id != requester_id:
        raise ValueError("Access denied.")
    return RatingRepository.get_all_by_rater(db, rater_user_id)


def update_rating(db: Session, rating_id: int, requester_id: int, rating_data: RatingCreate) -> Rating:
    """
    Update an existing rating by ID.
    Updates both the rating value and comment.
    """
    r = RatingRepository.get_by_id(db, rating_id)
    if not r or r.rater_id != requester_id:  # type: ignore[union-attr]
        raise ValueError("Rating not found or access denied.")
    rated_user_id = r.rated_user_id  # type: ignore[attr-defined]
    r.rating = rating_data.rating  # type: ignore[attr-defined]
    r.comment = rating_data.comment  # type: ignore[attr-defined]
    updated_rating = RatingRepository.update(db, r)
    # Update the rated user's average rating
    _update_user_rating(db, rated_user_id)
    return updated_rating


def delete_rating(db: Session, rating_id: int, requester_id: int, user_role: str = "user") -> None:
    """
    Delete a rating. Only the rater or an admin can delete.
    
    Args:
        db: Database session
        rating_id: ID of the rating to delete
        requester_id: ID of the user attempting to delete
        user_role: Role of the user attempting to delete ("user" or "admin")
    """
    r = RatingRepository.get_by_id(db, rating_id)
    if not r:
        raise ValueError("Rating not found.")
    
    # Allow deletion if user is the rater OR if user is an admin
    if r.rater_id != requester_id and user_role != "admin":  # type: ignore[union-attr]
        raise ValueError("Rating not found or access denied.")
    
    rated_user_id = r.rated_user_id  # type: ignore[attr-defined]
    RatingRepository.delete(db, r)
    # Update the rated user's average rating after deletion
    _update_user_rating(db, rated_user_id)
