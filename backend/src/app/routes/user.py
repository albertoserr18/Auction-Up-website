"""User routes.

This module defines API routes for user management and authentication.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.core.auth import create_access_token
from app.core.database import get_db
from app.core.dependencies import get_current_user, get_current_admin
from app.models.user import User
from app.schemas.token import Token
from app.schemas.user import UserCreate, UserUpdate
from app.schemas.user import User as UserSchema
from app.schemas.rating import Rating
from app.services.user import user_service
import app.services.rating as rating_service

# Note: The prefix is set in src/app/api/v1/routes.py as /api
api_router = APIRouter(
    prefix="/auth",
    tags=["Authentication & Users"],
)

# Use a separate router for general user operations
user_router = APIRouter(
    prefix="/users", 
    tags=["Authentication & Users"],
)


@api_router.post(
    "/register",
    response_model=UserSchema,
    status_code=status.HTTP_201_CREATED,
    summary="Registers a new user."
)
def register(
    user: UserCreate,
    db: Annotated[Session, Depends(get_db)],
) -> User:
    """
    Handles user registration.

    Args:
        user: User registration data (name, email, password)
        db: Database session

    Returns:
        User: Created user object
    """
    try:
        print(f"📝 Registration attempt for email: {user.email}")
        result = user_service.create(db=db, user=user)
        print(f"User registered successfully: {user.email}")
        return result
    except Exception as e:
        print(f"Registration error: {e}")
        import traceback
        print(traceback.format_exc())
        raise


@api_router.post("/login", response_model=Token, summary="Logs in a user and provides an authentication token.")
def login(
    form_data: Annotated[OAuth2PasswordRequestForm, Depends()], # Uses OAuth2 form for security schema compliance
    db: Annotated[Session, Depends(get_db)],
) -> Token:
    """
    Handles user login.

    Args:
        form_data: OAuth2 login form (username=email, password)
        db: Database session

    Returns:
        Token: Access token and type
    """
    user = user_service.authenticate(
        db,
        email=form_data.username,
        password=form_data.password,
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Note: We encode the user's email and role into the JWT payload
    access_token = create_access_token(data={"sub": user.email, "role": user.role})
    
    return Token(access_token=access_token, token_type="bearer")


@api_router.post("/logout", summary="Logs out the user (server-side token invalidation is implied).")
def logout() -> dict:
    """
    Simulated logout endpoint.
    JWT is stateless, so this primarily clears client-side credentials.
    """
    return {"success": True, "message": "User logged out."}


@api_router.get("/me", response_model=UserSchema, summary="Retrieves the current user's profile.")
def read_users_me(
    current_user: Annotated[User, Depends(get_current_user)],
) -> User:
    """
    Retrieves the profile of the currently authenticated user.

    Args:
        current_user: The authenticated user object fetched via dependency.

    Returns:
        User: Current user data
    """
    return current_user


# --- ADMIN/GENERAL USER ROUTES ---

@user_router.get("/", response_model=list[UserSchema], summary="Retrieves all users (Admin only).")
def read_users(
    db: Annotated[Session, Depends(get_db)],
    admin_user: Annotated[User, Depends(get_current_admin)], # Ensures only admins can proceed
) -> list[User]:
    """
    Retrieves a list of all users. Requires administrator privileges.
    """
    return user_service.get_all(db)


@user_router.get("/{id}/ratings", response_model=list[Rating], summary="Retrieves all ratings for a user.")
def get_user_ratings(
    id: int,
    db: Annotated[Session, Depends(get_db)],
) -> list[Rating]:
    """
    Retrieves all ratings received by a specific user.
    Public endpoint - anyone can view ratings for any user.
    """
    try:
        # Verify user exists
        user = user_service.get_by_id(db, id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found",
            )
        ratings = rating_service.get_ratings_for_user(db, id)
        return ratings
    except HTTPException:
        raise
    except Exception as e:
        # Log the error for debugging
        import traceback
        print(f"Error getting ratings for user {id}: {e}")
        print(traceback.format_exc())
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve ratings: {str(e)}",
        )


@user_router.get("/{id}", response_model=UserSchema, summary="Retrieves a user's profile.")
def read_user_profile(
    id: int,
    db: Annotated[Session, Depends(get_db)],
) -> User:
    """
    Retrieves a single user's profile by ID.
    """
    user = user_service.get_by_id(db, id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )
    return user


@user_router.put("/{id}", response_model=UserSchema, summary="Updates a user's profile.")
def update_user_profile(
    id: int,
    user_update: UserUpdate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> User:
    """
    Updates a user's profile. Only the user themselves or an admin can update.
    """
    if current_user.id != id and current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to update this profile.",
        )
    
    return user_service.update(db, id, user_update)


@user_router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT, summary="Deletes a user.")
def delete_user(
    id: int,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> None:
    """
    Deletes a user. Only the user themselves or an admin can delete.
    """
    if current_user.id != id and current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to delete this profile.",
        )
        
    user_service.delete(db, id)
    return

# Note: user_router is included directly in api/v1/routes.py
# to make it accessible at /api/users instead of /api/auth/users
