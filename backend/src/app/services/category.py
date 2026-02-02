from sqlalchemy.orm import Session
from app.models.category import Category
from app.repository.category import CategoryRepository
from app.schemas.category import CategoryCreate


def create_category(db: Session, category: CategoryCreate) -> Category:
    existing = CategoryRepository.get_by_name(db, category.name)
    if existing:
        raise ValueError("Category with this name already exists.")
    return CategoryRepository.create(db, category)


def get_categories(db: Session) -> list[Category]:
    return CategoryRepository.get_all(db)


def get_category(db: Session, category_id: int) -> Category:
    cat = CategoryRepository.get_by_id(db, category_id)
    if not cat:
        raise ValueError("Category not found.")
    return cat


def update_category(db: Session, category_id: int, data: CategoryCreate) -> Category:
    cat = CategoryRepository.get_by_id(db, category_id)
    if not cat:
        raise ValueError("Category not found.")
    dup = CategoryRepository.get_by_name(db, data.name)
    if dup and dup.id != category_id:  # type: ignore[union-attr]
        raise ValueError("Another category with this name already exists.")
    cat.name = data.name
    return CategoryRepository.update(db, cat)


def delete_category(db: Session, category_id: int) -> None:
    cat = CategoryRepository.get_by_id(db, category_id)
    if not cat:
        raise ValueError("Category not found.")
    CategoryRepository.delete(db, cat)
