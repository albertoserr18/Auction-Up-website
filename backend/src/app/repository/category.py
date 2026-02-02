"""Category repository.

This module provides data access layer for category operations.
"""

from sqlalchemy.orm import Session

from app.models.category import Category
from app.schemas.category import CategoryBase


class CategoryRepository:
    """Repository for category data access."""

    @staticmethod
    def get_by_name(db: Session, name: str) -> Category | None:
        """
        Get category by name.

        Args:
            db: Database session
            name: Category name

        Returns:
            Category | None: Category if found, None otherwise
        """
        return db.query(Category).filter(Category.name == name).first()

    @staticmethod
    def get_by_id(db: Session, category_id: int) -> Category | None:
        """
        Get category by ID.
        """
        return db.query(Category).filter(Category.id == category_id).first()

    @staticmethod
    def create(db: Session, category: CategoryBase) -> Category:
        """
        Create a new category.
        """
        db_category = Category(name=category.name)
        db.add(db_category)
        db.commit()
        db.refresh(db_category)
        return db_category

    @staticmethod
    def update(db: Session, db_category: Category) -> Category:
        """
        Update category (mutate db_category before calling).
        """
        db.commit()
        db.refresh(db_category)
        return db_category

    @staticmethod
    def delete(db: Session, db_category: Category) -> None:
        """
        Delete category.
        """
        db.delete(db_category)
        db.commit()

    @staticmethod
    def get_all(db: Session) -> list[Category]:
        """
        Get all categories.
        """
        return db.query(Category).all()
