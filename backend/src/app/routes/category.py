from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

import app.services.category as category_service
from app.core.auth import oauth2_scheme
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.schemas.category import CategoryCreate, Category

api_router = APIRouter(
    prefix="/category",
    tags=["Category"],
)

@api_router.post("/", response_model=Category, status_code=status.HTTP_201_CREATED)
async def create_category(
    category: CategoryCreate,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> Category:
    """Create a new category."""
    _ = get_current_user(token, db)
    try:
        return category_service.create_category(db, category)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))

@api_router.get("/", response_model=list[Category])
async def get_categories(
    db: Annotated[Session, Depends(get_db)],
) -> list[Category]:
    """List all categories. Public endpoint - no authentication required."""
    try:
        return category_service.get_categories(db)
    except Exception as e:
        print(f"Error getting categories: {e}")
        import traceback
        print(traceback.format_exc())
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve categories: {str(e)}"
        )

@api_router.get("/{category_id}", response_model=Category)
async def get_category(
    category_id: int,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> Category:
    """Get a specific category by ID."""
    _ = get_current_user(token, db)
    try:
        return category_service.get_category(db, category_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))

@api_router.put("/{category_id}", response_model=Category)
async def update_category(
    category_id: int,
    category: CategoryCreate,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> Category:
    """Update a category by ID."""
    _ = get_current_user(token, db)
    try:
        return category_service.update_category(db, category_id, category)
    except ValueError as exc:
        # name conflict -> 409; not found -> 404 (both are ValueError here, so default to 409 if contains 'exists')
        status_code = status.HTTP_409_CONFLICT if "exists" in str(exc).lower() else status.HTTP_404_NOT_FOUND
        raise HTTPException(status_code=status_code, detail=str(exc))

@api_router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_category(
    category_id: int,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> None:
    """Delete a category by ID."""
    _ = get_current_user(token, db)
    try:
        category_service.delete_category(db, category_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
