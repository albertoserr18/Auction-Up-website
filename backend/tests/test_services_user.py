"""Tests for user service."""

import pytest
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.user import User
from app.schemas.user import UserCreate, UserUpdate
from app.services.user import user_service


def test_create_user(db_session: Session) -> None:
    """Test creating a new user."""
    user_data = UserCreate(
        name="Test User",
        email="test@example.com",
        password="password123",
    )
    user = user_service.create(db_session, user_data)
    assert isinstance(user, User)
    assert user.name == "Test User"
    assert user.email == "test@example.com"
    assert user.hashed_password != "password123"  # Should be hashed


def test_create_user_duplicate_email(db_session: Session) -> None:
    """Test that creating a user with duplicate email raises error."""
    user_data = UserCreate(
        name="Test User",
        email="test@example.com",
        password="password123",
    )
    user_service.create(db_session, user_data)
    
    # Try to create another user with same email
    with pytest.raises(HTTPException) as exc_info:
        user_service.create(db_session, user_data)
    assert exc_info.value.status_code == 409


def test_authenticate_user_success(db_session: Session) -> None:
    """Test successful user authentication."""
    user_data = UserCreate(
        name="Test User",
        email="test@example.com",
        password="password123",
    )
    user_service.create(db_session, user_data)
    
    authenticated = user_service.authenticate(db_session, "test@example.com", "password123")
    assert authenticated is not None
    assert authenticated.email == "test@example.com"


def test_authenticate_user_wrong_password(db_session: Session) -> None:
    """Test authentication with wrong password."""
    user_data = UserCreate(
        name="Test User",
        email="test@example.com",
        password="password123",
    )
    user_service.create(db_session, user_data)
    
    authenticated = user_service.authenticate(db_session, "test@example.com", "wrongpassword")
    assert authenticated is None


def test_authenticate_user_not_found(db_session: Session) -> None:
    """Test authentication for non-existent user."""
    authenticated = user_service.authenticate(db_session, "nonexistent@example.com", "password123")
    assert authenticated is None


def test_get_user_by_id(db_session: Session) -> None:
    """Test getting user by ID."""
    user_data = UserCreate(
        name="Test User",
        email="test@example.com",
        password="password123",
    )
    created = user_service.create(db_session, user_data)
    
    retrieved = user_service.get(db_session, created.id, created.id)
    assert retrieved.id == created.id
    assert retrieved.email == "test@example.com"


def test_get_user_not_found(db_session: Session) -> None:
    """Test getting non-existent user."""
    with pytest.raises(HTTPException) as exc_info:
        user_service.get(db_session, 9999, 1)
    assert exc_info.value.status_code == 404


def test_update_user(db_session: Session) -> None:
    """Test updating user profile."""
    user_data = UserCreate(
        name="Test User",
        email="test@example.com",
        password="password123",
    )
    created = user_service.create(db_session, user_data)
    
    update_data = UserUpdate(name="Updated Name", email="updated@example.com")
    updated = user_service.update(db_session, created.id, update_data)
    assert updated.name == "Updated Name"
    assert updated.email == "updated@example.com"


def test_update_user_password(db_session: Session) -> None:
    """Test updating user password."""
    user_data = UserCreate(
        name="Test User",
        email="test@example.com",
        password="password123",
    )
    created = user_service.create(db_session, user_data)
    old_hash = created.hashed_password
    
    update_data = UserUpdate(password="newpassword456")
    updated = user_service.update(db_session, created.id, update_data)
    assert updated.hashed_password != old_hash
    # Verify new password works
    authenticated = user_service.authenticate(db_session, "test@example.com", "newpassword456")
    assert authenticated is not None


def test_update_user_duplicate_email(db_session: Session) -> None:
    """Test updating user with email that's already in use."""
    user1_data = UserCreate(
        name="User 1",
        email="user1@example.com",
        password="password123",
    )
    user2_data = UserCreate(
        name="User 2",
        email="user2@example.com",
        password="password123",
    )
    user1 = user_service.create(db_session, user1_data)
    user_service.create(db_session, user2_data)
    
    update_data = UserUpdate(email="user2@example.com")
    with pytest.raises(HTTPException) as exc_info:
        user_service.update(db_session, user1.id, update_data)
    assert exc_info.value.status_code == 409


def test_delete_user(db_session: Session) -> None:
    """Test deleting a user."""
    user_data = UserCreate(
        name="Test User",
        email="test@example.com",
        password="password123",
    )
    created = user_service.create(db_session, user_data)
    
    user_service.delete(db_session, created.id)
    
    # Verify user is deleted
    with pytest.raises(HTTPException) as exc_info:
        user_service.get(db_session, created.id, created.id)
    assert exc_info.value.status_code == 404


def test_list_all_users(db_session: Session) -> None:
    """Test listing all users."""
    user1_data = UserCreate(
        name="User 1",
        email="user1@example.com",
        password="password123",
    )
    user2_data = UserCreate(
        name="User 2",
        email="user2@example.com",
        password="password123",
    )
    user_service.create(db_session, user1_data)
    user_service.create(db_session, user2_data)
    
    users = user_service.list_all(db_session)
    assert len(users) >= 2

