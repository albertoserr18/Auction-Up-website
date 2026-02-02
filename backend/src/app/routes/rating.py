from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

import app.services.rating as rating_service
from app.core.auth import oauth2_scheme
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.schemas.rating import RatingCreate, Rating

api_router = APIRouter(
    prefix="/rating",
    tags=["Rating"],
)

@api_router.post("/", response_model=Rating, status_code=status.HTTP_201_CREATED)
async def create_rating(
    rating: RatingCreate,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> Rating:
    from app.core.websocket import manager
    
    user = get_current_user(token, db)
    try:
        created_rating = rating_service.create_rating(db, rating, user.id)
        
        # Broadcast rating update to notify users viewing the rated user's profile
        try:
            rating_data = Rating.model_validate(created_rating).model_dump()
            event = manager.format_event("rating_created", {
                "rated_user_id": rating.rated_user_id,
                "rating": rating_data,
            })
            await manager.broadcast(event)
            print(f"Broadcasted rating_created event for user {rating.rated_user_id}")
        except Exception as e:
            print(f"Error broadcasting rating: {e}")
            import traceback
            traceback.print_exc()
        
        return created_rating
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

@api_router.get("/", response_model=list[Rating])
async def get_ratings(
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> list[Rating]:
    user = get_current_user(token, db)
    return rating_service.get_ratings_for_user(db, user.id)

@api_router.delete("/{rating_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_rating(
    rating_id: int,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> None:
    from app.core.websocket import manager
    from app.repository.rating import RatingRepository
    
    user = get_current_user(token, db)
    try:
        # Get rating before deleting to know which user's reviews to refresh
        rating_obj = RatingRepository.get_by_id(db, rating_id)
        rated_user_id = rating_obj.rated_user_id if rating_obj else None  # type: ignore[attr-defined]
        
        rating_service.delete_rating(db, rating_id, user.id, user_role=user.role)
        
        # Broadcast rating deletion
        if rated_user_id:
            try:
                event = manager.format_event("rating_deleted", {
                    "rated_user_id": rated_user_id,
                    "rating_id": rating_id,
                })
                await manager.broadcast(event)
                print(f"Broadcasted rating_deleted event for user {rated_user_id}")
            except Exception as e:
                print(f"Error broadcasting rating deletion: {e}")
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))

@api_router.put("/{rating_id}", response_model=Rating)
async def update_rating(
    rating_id: int,
    rating: RatingCreate,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> Rating:
    from app.core.websocket import manager
    
    user = get_current_user(token, db)
    try:
        updated_rating = rating_service.update_rating(db, rating_id, user.id, rating)
        
        # Broadcast rating update
        try:
            rating_data = Rating.model_validate(updated_rating).model_dump()
            event = manager.format_event("rating_updated", {
                "rated_user_id": updated_rating.rated_user_id,
                "rating": rating_data,
            })
            await manager.broadcast(event)
            print(f"Broadcasted rating_updated event for user {updated_rating.rated_user_id}")
        except Exception as e:
            print(f"Error broadcasting rating update: {e}")
        
        return updated_rating
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))

@api_router.get("/{rating_id}", response_model=Rating)
async def get_rating(
    rating_id: int,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> Rating | None:
    user = get_current_user(token, db)
    try:
        return rating_service.get_rating(db, rating_id, user.id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
