from collections.abc import Generator
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.auth import create_access_token, get_password_hash
from app.core.database import Base
from app.models.category import Category
from app.models.user import User
from app.main import app


TEST_DATABASE_URL = "sqlite+pysqlite:///:memory:"
test_engine = create_engine(TEST_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


@pytest.fixture(scope="session", autouse=True)
def setup_test_database() -> Generator[None, None, None]:
    Base.metadata.create_all(bind=test_engine)
    try:
        yield
    finally:
        Base.metadata.drop_all(bind=test_engine)


@pytest.fixture()
def db_session(setup_test_database: None) -> Generator[Session, None, None]:
    # Use a transaction that we can rollback
    connection = test_engine.connect()
    transaction = connection.begin()
    session = Session(bind=connection)
    try:
        yield session
    finally:
        session.close()
        transaction.rollback()
        connection.close()


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    from app.core.database import get_db

    def override_get_db() -> Generator[Session, None, None]:
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture()
def seed_user_and_category(db_session: Session) -> tuple[User, Category]:
    # Check if category already exists, if not create it
    category = db_session.query(Category).filter(Category.name == "Electronics").first()
    if not category:
        category = Category(name="Electronics")
        db_session.add(category)
    
    user = User(
        name="Test Seller",
        email="seller@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    db_session.refresh(category)
    return user, category


@pytest.fixture()
def auth_header(seed_user_and_category: tuple[User, Category]) -> dict[str, str]:
    user, _ = seed_user_and_category
    token = create_access_token(
        data={"sub": user.email, "role": user.role},
        expires_delta=timedelta(minutes=30),
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def second_user(db_session: Session) -> User:
    """Create a second user for testing interactions."""
    user = User(
        name="Test Buyer",
        email="buyer@example.com",
        hashed_password=get_password_hash("password123"),
        role="user",
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture()
def admin_user(db_session: Session) -> User:
    """Create an admin user for testing admin operations."""
    user = User(
        name="Admin User",
        email="admin@example.com",
        hashed_password=get_password_hash("password123"),
        role="admin",
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture()
def admin_auth_header(admin_user: User) -> dict[str, str]:
    """Create auth header for admin user."""
    token = create_access_token(
        data={"sub": admin_user.email, "role": admin_user.role},
        expires_delta=timedelta(minutes=30),
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def second_user_auth_header(second_user: User) -> dict[str, str]:
    """Create auth header for second user."""
    token = create_access_token(
        data={"sub": second_user.email, "role": second_user.role},
        expires_delta=timedelta(minutes=30),
    )
    return {"Authorization": f"Bearer {token}"}


