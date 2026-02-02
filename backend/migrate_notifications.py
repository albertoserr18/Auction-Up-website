"""
Migration script to add type and related_auction_id columns to notifications table.
Run this script once to update your database schema.
"""
import sys
from pathlib import Path

# Add src to path
sys.path.insert(0, str(Path(__file__).parent / "src"))

from sqlalchemy import text
from app.core.database import engine

def migrate_notifications():
    """Add type and related_auction_id columns to notifications table."""
    print("Starting notifications table migration...")
    
    try:
        with engine.connect() as conn:
            # Check if columns already exist
            check_type = text("""
                SELECT column_name 
                FROM information_schema.columns 
                WHERE table_name='notifications' AND column_name='type'
            """)
            check_auction = text("""
                SELECT column_name 
                FROM information_schema.columns 
                WHERE table_name='notifications' AND column_name='related_auction_id'
            """)
            
            type_exists = conn.execute(check_type).fetchone()
            auction_exists = conn.execute(check_auction).fetchone()
            
            if type_exists:
                print("Column 'type' already exists, skipping...")
            else:
                print("Adding 'type' column...")
                conn.execute(text("ALTER TABLE notifications ADD COLUMN type VARCHAR(50)"))
                conn.commit()
                print("✓ Added 'type' column")
            
            if auction_exists:
                print("Column 'related_auction_id' already exists, skipping...")
            else:
                print("Adding 'related_auction_id' column...")
                conn.execute(text("""
                    ALTER TABLE notifications 
                    ADD COLUMN related_auction_id INTEGER 
                    REFERENCES auctions(id)
                """))
                conn.commit()
                print("✓ Added 'related_auction_id' column")
            
            print("Migration completed successfully!")
            
    except Exception as e:
        print(f"Error during migration: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)

if __name__ == "__main__":
    migrate_notifications()

