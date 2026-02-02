"""Tests for notification service."""

import pytest
from sqlalchemy.orm import Session

from app.models.notification import Notification
from app.models.user import User
from app.schemas.notification import NotificationCreate
from app.services import notification as notification_service
from app.core.auth import get_password_hash


def test_create_notification(db_session: Session, seed_user_and_category: tuple[User, None]) -> None:
    """Test creating a notification."""
    user, _ = seed_user_and_category
    
    notification_data = NotificationCreate(
        user_id=user.id,
        message="Test notification",
        notification_type="bid",
    )
    notification = notification_service.create_notification(db_session, notification_data, user.id)
    assert isinstance(notification, Notification)
    assert notification.message == "Test notification"
    assert notification.user_id == user.id


def test_create_notification_access_denied(
    db_session: Session, seed_user_and_category: tuple[User, None]
) -> None:
    """Test creating notification with wrong user ID."""
    user1, _ = seed_user_and_category
    
    user2 = User(
        name="User 2",
        email="user2@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    db_session.add(user2)
    db_session.commit()
    db_session.refresh(user2)
    
    notification_data = NotificationCreate(
        user_id=user1.id,
        message="Test notification",
        notification_type="bid",
    )
    
    with pytest.raises(ValueError, match="Access denied"):
        notification_service.create_notification(db_session, notification_data, user2.id)


def test_get_notification(
    db_session: Session, seed_user_and_category: tuple[User, None]
) -> None:
    """Test getting a notification by ID."""
    user, _ = seed_user_and_category
    
    notification_data = NotificationCreate(
        user_id=user.id,
        message="Test notification",
        notification_type="bid",
    )
    created = notification_service.create_notification(db_session, notification_data, user.id)
    
    retrieved = notification_service.get_notification(db_session, created.id, user.id)
    assert retrieved.id == created.id
    assert retrieved.message == "Test notification"


def test_get_notification_access_denied(
    db_session: Session, seed_user_and_category: tuple[User, None]
) -> None:
    """Test getting notification with wrong user ID."""
    user1, _ = seed_user_and_category
    
    user2 = User(
        name="User 2",
        email="user2@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    db_session.add(user2)
    db_session.commit()
    db_session.refresh(user2)
    
    notification_data = NotificationCreate(
        user_id=user1.id,
        message="Test notification",
        notification_type="bid",
    )
    created = notification_service.create_notification(db_session, notification_data, user1.id)
    
    with pytest.raises(ValueError, match="access denied"):
        notification_service.get_notification(db_session, created.id, user2.id)


def test_get_notifications_for_user(
    db_session: Session, seed_user_and_category: tuple[User, None]
) -> None:
    """Test getting all notifications for a user."""
    user, _ = seed_user_and_category
    
    notification_service.create_notification(
        db_session,
        NotificationCreate(user_id=user.id, message="Notification 1", notification_type="bid"),
        user.id,
    )
    notification_service.create_notification(
        db_session,
        NotificationCreate(user_id=user.id, message="Notification 2", notification_type="bid"),
        user.id,
    )
    
    notifications = notification_service.get_notifications_for_user(db_session, user.id)
    assert len(notifications) >= 2


def test_mark_as_read(
    db_session: Session, seed_user_and_category: tuple[User, None]
) -> None:
    """Test marking a notification as read."""
    user, _ = seed_user_and_category
    
    notification_data = NotificationCreate(
        user_id=user.id,
        message="Test notification",
        notification_type="bid",
    )
    created = notification_service.create_notification(db_session, notification_data, user.id)
    
    updated = notification_service.mark_as_read(db_session, created.id, user.id)
    assert updated.is_read == 1


def test_delete_notification(
    db_session: Session, seed_user_and_category: tuple[User, None]
) -> None:
    """Test deleting a notification."""
    user, _ = seed_user_and_category
    
    notification_data = NotificationCreate(
        user_id=user.id,
        message="Test notification",
        notification_type="bid",
    )
    created = notification_service.create_notification(db_session, notification_data, user.id)
    
    notification_service.delete_notification(db_session, created.id, user.id)
    
    # Verify notification is deleted
    with pytest.raises(ValueError, match="not found"):
        notification_service.get_notification(db_session, created.id, user.id)

