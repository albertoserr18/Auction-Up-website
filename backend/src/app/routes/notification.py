from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

import app.services.notification as notification_service
from app.core.auth import oauth2_scheme
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.schemas.notification import Notification, NotificationCreate

api_router = APIRouter(
    prefix="/notifications",
    tags=["Notifications"],
)

@api_router.get("/", response_model=list[Notification])
async def get_notifications(
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> list[Notification]:
    user = get_current_user(token, db)
    return notification_service.get_notifications_for_user(db, user.id)


@api_router.post("/", response_model=Notification, status_code=status.HTTP_201_CREATED)
async def create_notification(
    payload: NotificationCreate,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> Notification:
    user = get_current_user(token, db)
    try:
        return notification_service.create_notification(db, payload, user.id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc))

@api_router.put("/{notification_id}/read", response_model=Notification)
async def mark_notification_as_read(
    notification_id: int,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> Notification:
    user = get_current_user(token, db)
    try:
        return notification_service.mark_as_read(db, notification_id, user.id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))

@api_router.delete("/{notification_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_notification(
    notification_id: int,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> None:
    user = get_current_user(token, db)
    try:
        notification_service.delete_notification(db, notification_id, user.id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
