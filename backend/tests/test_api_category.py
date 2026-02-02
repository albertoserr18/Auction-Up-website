"""Tests for category API routes."""

from fastapi.testclient import TestClient


def test_create_category(client: TestClient, auth_header: dict[str, str]) -> None:
    """Test creating a category."""
    payload = {"name": "New Category"}
    response = client.post("/api/category/", json=payload, headers=auth_header)
    assert response.status_code == 201
    data = response.json()
    assert data["name"] == "New Category"


def test_get_categories(client: TestClient, auth_header: dict[str, str]) -> None:
    """Test getting all categories."""
    response = client.get("/api/category/", headers=auth_header)
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)


def test_get_category(client: TestClient, auth_header: dict[str, str], seed_user_and_category: tuple) -> None:
    """Test getting a category by ID."""
    _, category = seed_user_and_category
    response = client.get(f"/api/category/{category.id}", headers=auth_header)
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == category.id
    assert data["name"] == category.name


def test_update_category(
    client: TestClient, auth_header: dict[str, str], seed_user_and_category: tuple
) -> None:
    """Test updating a category."""
    _, category = seed_user_and_category
    payload = {"name": "Updated Category"}
    response = client.put(f"/api/category/{category.id}", json=payload, headers=auth_header)
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "Updated Category"


def test_delete_category(
    client: TestClient, auth_header: dict[str, str], seed_user_and_category: tuple
) -> None:
    """Test deleting a category."""
    _, category = seed_user_and_category
    response = client.delete(f"/api/category/{category.id}", headers=auth_header)
    assert response.status_code == 204

