"""Tests for category service."""

import pytest
from sqlalchemy.orm import Session

from app.models.category import Category
from app.schemas.category import CategoryCreate
from app.services import category as category_service


def test_create_category(db_session: Session) -> None:
    """Test creating a new category."""
    category_data = CategoryCreate(name="Books")
    category = category_service.create_category(db_session, category_data)
    assert isinstance(category, Category)
    assert category.name == "Books"


def test_create_category_duplicate(db_session: Session) -> None:
    """Test that creating duplicate category raises error."""
    category_data = CategoryCreate(name="Electronics")
    category_service.create_category(db_session, category_data)
    
    with pytest.raises(ValueError, match="already exists"):
        category_service.create_category(db_session, category_data)


def test_get_categories(db_session: Session) -> None:
    """Test getting all categories."""
    category1 = CategoryCreate(name="Category1")
    category2 = CategoryCreate(name="Category2")
    category_service.create_category(db_session, category1)
    category_service.create_category(db_session, category2)
    
    categories = category_service.get_categories(db_session)
    assert len(categories) >= 2


def test_get_category(db_session: Session) -> None:
    """Test getting a category by ID."""
    category_data = CategoryCreate(name="Test Category")
    created = category_service.create_category(db_session, category_data)
    
    retrieved = category_service.get_category(db_session, created.id)
    assert retrieved.id == created.id
    assert retrieved.name == "Test Category"


def test_get_category_not_found(db_session: Session) -> None:
    """Test getting non-existent category."""
    with pytest.raises(ValueError, match="not found"):
        category_service.get_category(db_session, 9999)


def test_update_category(db_session: Session) -> None:
    """Test updating a category."""
    category_data = CategoryCreate(name="Old Name")
    created = category_service.create_category(db_session, category_data)
    
    update_data = CategoryCreate(name="New Name")
    updated = category_service.update_category(db_session, created.id, update_data)
    assert updated.name == "New Name"


def test_update_category_duplicate_name(db_session: Session) -> None:
    """Test updating category with duplicate name."""
    cat1 = category_service.create_category(db_session, CategoryCreate(name="Category1"))
    cat2 = category_service.create_category(db_session, CategoryCreate(name="Category2"))
    
    update_data = CategoryCreate(name="Category2")
    with pytest.raises(ValueError, match="already exists"):
        category_service.update_category(db_session, cat1.id, update_data)


def test_delete_category(db_session: Session) -> None:
    """Test deleting a category."""
    category_data = CategoryCreate(name="To Delete")
    created = category_service.create_category(db_session, category_data)
    
    category_service.delete_category(db_session, created.id)
    
    # Verify category is deleted
    with pytest.raises(ValueError, match="not found"):
        category_service.get_category(db_session, created.id)

