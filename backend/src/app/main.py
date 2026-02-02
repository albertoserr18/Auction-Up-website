from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
import traceback

print("Starting application...")

print("Loading settings...")
from app.core.settings import settings
print(f"Settings loaded. Database URL: {settings.database_url[:30]}..." if len(settings.database_url) > 30 else f"Settings loaded. Database URL: {settings.database_url}")

print("Loading database...")
from app.core.database import Base, engine 
print("Database engine created")

print("Loading models...")
from app.models import user as user_models 
from app.models import category as category_models
from app.models import auction as auction_models
from app.models import bid as bid_models 
from app.models import watchlist as watchlist_models 
from app.models import order as order_models 
from app.models import rating as rating_models 
from app.models import notification as notification_models
from app.models import message as message_models
print("All models imported")

print("Loading routes...")
from app.api.v1.routes import api_router
print("Routes imported") 

# Import for seeding
from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.models.category import Category
from app.models.user import User
from app.core.auth import get_password_hash

# Test database connection before creating tables
def test_db_connection():
    try:
        print("Testing database connection...")
        from sqlalchemy import text
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
            conn.commit()
        print("Database connection successful")
        return True
    except Exception as e:
        print(f"Database connection error: {e}")
        import traceback
        print(traceback.format_exc())
        return False

# Test connection
db_connected = test_db_connection()

# Create tables (this must happen AFTER all models are imported so Base.metadata has all tables)
if db_connected:
    try:
        print("Creating database tables...")
        Base.metadata.create_all(bind=engine)
        print("Database tables created/verified")
        
        # Migrate notifications table if needed (add type and related_auction_id columns)
        try:
            from sqlalchemy import text, inspect
            inspector = inspect(engine)
            columns = [col['name'] for col in inspector.get_columns('notifications')]
            
            if 'type' not in columns:
                print("Adding 'type' column to notifications table...")
                with engine.connect() as conn:
                    conn.execute(text("ALTER TABLE notifications ADD COLUMN type VARCHAR(50)"))
                    conn.commit()
                print("✓ Added 'type' column")
            
            if 'related_auction_id' not in columns:
                print("Adding 'related_auction_id' column to notifications table...")
                with engine.connect() as conn:
                    conn.execute(text("""
                        ALTER TABLE notifications 
                        ADD COLUMN related_auction_id INTEGER 
                        REFERENCES auctions(id)
                    """))
                    conn.commit()
                print("✓ Added 'related_auction_id' column")
        except Exception as migration_error:
            print(f"Note: Could not migrate notifications table (may already be migrated): {migration_error}")
            
    except Exception as e:
        print(f"Could not create tables: {e}")
        import traceback
        print(traceback.format_exc())
else:
    print("Skipping table creation - database not connected")

# Seed default categories if database is empty
def seed_default_categories():
    """Seed default categories if they don't exist."""
    if not db_connected:
        print("Skipping category seeding - database not connected")
        return
        
    try:
        db: Session = SessionLocal()
        try:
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
            
            created_count = 0
            for category_name in DEFAULT_CATEGORIES:
                existing = db.query(Category).filter(Category.name == category_name).first()
                if not existing:
                    new_category = Category(name=category_name)
                    db.add(new_category)
                    created_count += 1
                    print(f"Created category: {category_name}")
            
            db.commit()
            if created_count > 0:
                print(f"Seeded {created_count} new categories.")
            else:
                print("All default categories already exist.")
        except Exception as e:
            db.rollback()
            print(f"Error seeding categories: {e}")
            import traceback
            print(traceback.format_exc())
        finally:
            db.close()
    except Exception as e:
        print(f"Error seeding categories (import error): {e}")
        import traceback
        print(traceback.format_exc())

# Seed default admin user if it doesn't exist
def seed_default_admin():
    """Seed default admin user if it doesn't exist."""
    if not db_connected:
        print("Skipping admin seeding - database not connected")
        return
        
    try:
        db: Session = SessionLocal()
        try:
            # Check if admin user exists
            admin_email = "admin@example.com"
            existing_admin = db.query(User).filter(User.email == admin_email).first()
            
            if not existing_admin:
                # Create admin user
                admin_password = "admin123"
                hashed_password = get_password_hash(admin_password)
                
                admin_user = User(
                    name="Admin User",
                    email=admin_email,
                    hashed_password=hashed_password,
                    role="admin"
                )
                db.add(admin_user)
                db.commit()
                print(f"✓ Seeded default admin user: {admin_email} / {admin_password}")
            else:
                # Ensure existing admin user has admin role
                if existing_admin.role != "admin":
                    existing_admin.role = "admin"
                    db.commit()
                    print(f"✓ Updated existing user to admin: {admin_email}")
                else:
                    print(f"Admin user already exists: {admin_email}")
        except Exception as e:
            db.rollback()
            print(f"Error seeding admin user: {e}")
            import traceback
            print(traceback.format_exc())
        finally:
            db.close()
    except Exception as e:
        print(f"Error seeding admin user (import error): {e}")
        import traceback
        print(traceback.format_exc())

# Seed categories on startup
if db_connected:
    print("Seeding default categories...")
    seed_default_categories()
    
# Seed admin user on startup
if db_connected:
    print("Seeding default admin user...")
    seed_default_admin()

app = FastAPI(
    title=settings.app_name,
    description="Auction Up is an online marketplace for bidding on and selling items.", 
    version=settings.app_version,
)

# Middleware - CORS must be added before exception handlers
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

# Request logging middleware - must be AFTER CORS but BEFORE routes are registered
@app.middleware("http")
async def log_requests(request: Request, call_next):
    import time
    start_time = time.time()
    print(f"Request: {request.method} {request.url.path}")
    try:
        response = await call_next(request)
        elapsed = time.time() - start_time
        print(f"Response: {request.method} {request.url.path} -> {response.status_code} ({elapsed:.3f}s)")
        return response
    except Exception as e:
        elapsed = time.time() - start_time
        print(f"Error in {request.method} {request.url.path} after {elapsed:.3f}s: {e}")
        import traceback
        traceback.print_exc()
        raise


# Global exception handler to ensure CORS headers are always included
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Handle all exceptions and ensure CORS headers are included"""
    print(f"Unhandled exception: {exc}")
    print(traceback.format_exc())
    
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "detail": str(exc) if str(exc) else "Internal server error",
            "type": type(exc).__name__
        },
        headers={
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "*",
            "Access-Control-Allow-Headers": "*",
        }
    )


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    """Handle HTTP exceptions with CORS headers"""
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail},
        headers={
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "*",
            "Access-Control-Allow-Headers": "*",
        }
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Handle validation errors with CORS headers"""
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"detail": exc.errors()},
        headers={
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "*",
            "Access-Control-Allow-Headers": "*",
        }
    )


print("Registering routers...")
app.include_router(api_router)
print("Routers registered")

# Health check endpoint for Railway
@app.get("/", include_in_schema=False)
async def root():
    print("Health check: /")
    return {"status": "ok", "message": "Auction Up API is running"}

@app.get("/health", include_in_schema=False)
async def health():
    print("Health check: /health")
    return {"status": "healthy", "service": "auction-api"}

print("Application startup complete!")
