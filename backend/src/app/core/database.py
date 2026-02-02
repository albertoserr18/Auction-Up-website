from collections.abc import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, declarative_base, sessionmaker

from app.core.settings import settings

# Handle PostgreSQL SSL mode
database_url = settings.database_url
# Railway PostgreSQL may require SSL
# If DATABASE_URL is PostgreSQL and doesn't have sslmode, add it
if database_url.startswith("postgresql") and "sslmode" not in database_url:
    # Try to append sslmode, but don't break if already has query params
    separator = "&" if "?" in database_url else "?"
    database_url = f"{database_url}{separator}sslmode=require"

# Build engine arguments for PostgreSQL
engine_args = {
    "pool_pre_ping": True,  # Test connections before using
    "pool_recycle": 300,  # Recycle connections after 5 minutes
    "pool_timeout": 10,  # Timeout after 10 seconds
}

# Create engine - this doesn't actually connect until first use
engine = create_engine(
    database_url,
    **engine_args
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db() -> Generator[Session]:
    """Get database session."""
    db = SessionLocal()
    try:
        yield db
        db.commit()
    except Exception as e:
        db.rollback()
        print(f"Database error in get_db: {e}")
        import traceback
        print(traceback.format_exc())
        raise
    finally:
        db.close()

