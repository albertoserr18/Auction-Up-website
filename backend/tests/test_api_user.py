"""Tests for user API routes."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.user import User


def test_register_user(client: TestClient, db_session: Session) -> None:
    """Test user registration."""
    payload = {
        "name": "New User",
        "email": "newuser@example.com",
        "password": "password123",
    }
    response = client.post("/api/auth/register", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert data["name"] == "New User"
    assert data["email"] == "newuser@example.com"
    assert "password" not in data  # Password should not be in response


def test_register_duplicate_email(client: TestClient, db_session: Session) -> None:
    """Test registration with duplicate email."""
    payload = {
        "name": "User 1",
        "email": "duplicate@example.com",
        "password": "password123",
    }
    client.post("/api/auth/register", json=payload)
    
    # Try to register again with same email
    response = client.post("/api/auth/register", json=payload)
    assert response.status_code == 409


def test_login_success(client: TestClient, db_session: Session) -> None:
    """Test successful login."""
    # First register a user
    register_payload = {
        "name": "Login User",
        "email": "login@example.com",
        "password": "password123",
    }
    client.post("/api/auth/register", json=register_payload)
    
    # Now login
    login_data = {
        "username": "login@example.com",  # OAuth2 uses 'username' for email
        "password": "password123",
    }
    response = client.post("/api/auth/login", data=login_data)
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"


def test_login_wrong_password(client: TestClient, db_session: Session) -> None:
    """Test login with wrong password."""
    register_payload = {
        "name": "Login User",
        "email": "login@example.com",
        "password": "password123",
    }
    client.post("/api/auth/register", json=register_payload)
    
    login_data = {
        "username": "login@example.com",
        "password": "wrongpassword",
    }
    response = client.post("/api/auth/login", data=login_data)
    assert response.status_code == 401


def test_get_current_user(client: TestClient, auth_header: dict[str, str]) -> None:
    """Test getting current user profile."""
    response = client.get("/api/auth/me", headers=auth_header)
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == "seller@example.com"


def test_get_user_profile(client: TestClient, seed_user_and_category: tuple[User, None]) -> None:
    """Test getting user profile by ID."""
    user, _ = seed_user_and_category
    # This route doesn't require authentication
    # Note: user_router is included in api_router which has prefix /auth, so path is /api/auth/users/{id}
    response = client.get(f"/api/auth/users/{user.id}")
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == user.id
    assert data["email"] == user.email


def test_update_user_profile(
    client: TestClient, auth_header: dict[str, str], seed_user_and_category: tuple[User, None]
) -> None:
    """Test updating user profile."""
    user, _ = seed_user_and_category
    payload = {
        "name": "Updated Name",
    }
    # Note: user_router is included in api_router which has prefix /auth, so path is /api/auth/users/{id}
    response = client.put(f"/api/auth/users/{user.id}", json=payload, headers=auth_header)
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "Updated Name"


def test_delete_user(
    client: TestClient, auth_header: dict[str, str], seed_user_and_category: tuple[User, None]
) -> None:
    """Test deleting user."""
    user, _ = seed_user_and_category
    # Note: user_router is included in api_router which has prefix /auth, so path is /api/auth/users/{id}
    response = client.delete(f"/api/auth/users/{user.id}", headers=auth_header)
    assert response.status_code == 204


def test_logout(client: TestClient) -> None:
    """Test logout endpoint."""
    response = client.post("/api/auth/logout")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True

