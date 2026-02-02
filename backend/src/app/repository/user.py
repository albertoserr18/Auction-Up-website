"""User repository.

This module provides data access layer for user operations.
"""

from sqlalchemy.orm import Session

from app.models.user import User
from app.schemas.user import UserCreate, UserUpdate


class UserRepository:
    """Repository for user data access."""

    @staticmethod
    def get_by_email(db: Session, email: str) -> User | None:
        """
        Get user by email.
        """
        return db.query(User).filter(User.email == email).first()

    @staticmethod
    def get_by_id(db: Session, user_id: int) -> User | None:
        """
        Get user by ID.
        """
        return db.query(User).filter(User.id == user_id).first()

    @staticmethod
    def create(db: Session, user: UserCreate, hashed_password: str) -> User:
        """
        Create a new user.

        Args:
            db: Database session
            user: User creation data
            hashed_password: Already encrypted password
        """
        db_user = User(
            name=user.name,
            email=user.email,
            hashed_password=hashed_password,
        )
        db.add(db_user)
        db.commit()
        db.refresh(db_user)
        return db_user

    @staticmethod
    def update(db: Session, db_user: User, user_update: UserUpdate) -> User:
        """
        Update user. (Mutate `db_user` before calling.)
        """
        if user_update.name is not None:
            db_user.name = user_update.name
        if user_update.email is not None:
            db_user.email = user_update.email
        if user_update.password is not None:
            # Caller should make sure this is ALREADY hashed
            db_user.hashed_password = user_update.password
        if user_update.profile_picture is not None:
            db_user.profile_picture = user_update.profile_picture

        db.commit()
        db.refresh(db_user)
        return db_user

    @staticmethod
    def delete(db: Session, db_user: User) -> None:
        """
        Delete user.
        """
        db.delete(db_user)
        db.commit()

    @staticmethod
    def get_all(db: Session) -> list[User]:
        """
        Get all users.
        """
        return db.query(User).all()
