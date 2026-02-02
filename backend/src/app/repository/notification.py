"""Notification repository.

This module provides data access layer for notification operations.
"""

from sqlalchemy.orm import Session

from app.models.notification import Notification
from app.schemas.notification import NotificationCreate


class NotificationRepository:
    """Repository for notification data access."""

    @staticmethod
    def get_by_id(db: Session, notification_id: int) -> Notification | None:
        """
        Get notification by ID.

        Args:
            db: Database session
            notification_id: Notification ID

        Returns:
            Notification | None: Notification if found, None otherwise
        """
        return (
            db.query(Notification)
            .filter(Notification.id == notification_id)
            .first()
        )

    @staticmethod
    def create(db: Session, notification: NotificationCreate) -> Notification:
        """
        Create a new notification.

        Args:
            db: Database session
            notification: Notification creation data

        Returns:
            Notification: Created notification
        """
        db_notification = Notification(
            user_id=notification.user_id,
            message=notification.message,
            type=notification.type,
            related_auction_id=notification.related_auction_id,
        )
        db.add(db_notification)
        db.commit()
        db.refresh(db_notification)
        return db_notification

    @staticmethod
    def update(db: Session, db_notification: Notification) -> Notification:
        """
        Update notification.

        Args:
            db: Database session
            db_notification: Notification instance to update

        Returns:
            Notification: Updated notification
        """
        db.commit()
        db.refresh(db_notification)
        return db_notification

    @staticmethod
    def delete(db: Session, db_notification: Notification) -> None:
        """
        Delete notification.

        Args:
            db: Database session
            db_notification: Notification instance to delete
        """
        db.delete(db_notification)
        db.commit()

    @staticmethod
    def get_all_for_user(db: Session, user_id: int) -> list[Notification]:
        """
        Get all notifications for a user.

        Args:
            db: Database session
            user_id: ID of the user

        Returns:
            list[Notification]: List of notifications
        """
        return (
            db.query(Notification)
            .filter(Notification.user_id == user_id)
            .all()
        )

    @staticmethod
    def clear_related_auction_id(db: Session, auction_id: int) -> None:
        """
        Clear related_auction_id for all notifications referencing a specific auction.
        This is used before deleting an auction to avoid foreign key violations.

        Args:
            db: Database session
            auction_id: ID of the auction to clear references for
        """
        db.query(Notification).filter(
            Notification.related_auction_id == auction_id
        ).update({Notification.related_auction_id: None})
        db.commit()