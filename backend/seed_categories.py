"""
Script to seed default categories into the database.
Run this script to create default categories if they don't exist.
"""
import sys
from pathlib import Path

# Add the src directory to the path
backend_dir = Path(__file__).parent
src_dir = backend_dir / "src"
sys.path.insert(0, str(src_dir))

from sqlalchemy.orm import Session
from app.core.database import SessionLocal, engine, Base
from app.models.category import Category
# Import all models to ensure relationships are properly set up
from app.models import user, category, auction, bid, watchlist, order, rating, notification

# Default categories to create
DEFAULT_CATEGORIES = [
    "Electronics",
    "Jewelry",
    "Shoes",
    "Toys",
    "Collectibles",
    "Art",
    "Cars",
    "Clothing",
    "Furniture",
    "Sports & Outdoors"
]

def seed_categories():
    """Create default categories if they don't exist."""
    db: Session = SessionLocal()
    try:
        created_count = 0
        for category_name in DEFAULT_CATEGORIES:
            # Check if category already exists
            existing = db.query(Category).filter(Category.name == category_name).first()
            if not existing:
                new_category = Category(name=category_name)
                db.add(new_category)
                created_count += 1
                print(f"Created category: {category_name}")
            else:
                print(f"Category already exists: {category_name}")
        
        db.commit()
        print(f"\nSuccessfully created {created_count} new categories.")
        print(f"Total categories in database: {len(db.query(Category).all())}")
    except Exception as e:
        db.rollback()
        print(f"Error seeding categories: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    print("Seeding default categories...")
    seed_categories()
    print("Done!")

