from typing import Annotated

from fastapi import Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.auth import oauth2_scheme, verify_token
from app.core.database import get_db
from app.models.user import User
from app.services.user import user_service


def get_current_user(
    token: Annotated[str, Depends(oauth2_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    """
    Get the current authenticated user from JWT token.

    Args:
        token: JWT access token
        db: Database session

    Returns:
        User: Current authenticated user

    Raises:
        HTTPException: If token is invalid or user not found
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    payload = verify_token(token)
    if payload is None:
        print(f"Token verification failed for token: {token[:20]}...")
        raise credentials_exception

    email: str | None = payload.get("sub")
    if email is None:
        print("Token payload missing 'sub' (email) field")
        raise credentials_exception

    # Note: user_service must be defined/imported correctly for this to work.
    user = user_service.get_by_email(db, email=email)
    if user is None:
        print(f"User not found for email: {email}")
        raise credentials_exception

    return user


def get_current_user_optional(token: str | None, db: Session) -> User | None:
    """
    Get the current authenticated user from JWT token, but return None if invalid.
    Used for optional authentication (e.g., WebSocket connections).
    """
    if not token:
        return None
    
    try:
        payload = verify_token(token)
        if payload is None:
            return None
        
        email: str | None = payload.get("sub")
        if email is None:
            return None
        
        user = user_service.get_by_email(db, email=email)
        return user
    except Exception:
        return None


def get_current_admin(current_user: Annotated[User, Depends(get_current_user)]) -> User:
    """
    Dependency to check if the current authenticated user has the 'admin' role.

    This depends on get_current_user running successfully first.
    """
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to perform this action (Admin access required).",
        )
    return current_user


