from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session

import app.services.message as message_service
from app.core.auth import oauth2_scheme
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.schemas.message import Message, MessageCreate

api_router = APIRouter(
    prefix="/messages",
    tags=["Messages"],
)

@api_router.get("/received", response_model=list[Message])
async def get_received_messages(
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> list[Message]:
    user = get_current_user(token, db)
    return message_service.get_received_messages(db, user.id)

@api_router.get("/sent", response_model=list[Message])
async def get_sent_messages(
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> list[Message]:
    user = get_current_user(token, db)
    return message_service.get_sent_messages(db, user.id)

@api_router.get("/conversation/{user_id}", response_model=list[Message])
async def get_conversation(
    user_id: int,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> list[Message]:
    current_user = get_current_user(token, db)
    return message_service.get_conversation(db, current_user.id, user_id)

@api_router.post("/", response_model=Message, status_code=status.HTTP_201_CREATED)
async def create_message(
    message_data: MessageCreate,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> Message:
    user = get_current_user(token, db)
    try:
        return message_service.create_message(db, message_data, user.id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

@api_router.put("/{message_id}/read", response_model=Message)
async def mark_message_as_read(
    message_id: int,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> Message:
    user = get_current_user(token, db)
    try:
        return message_service.mark_message_as_read(db, message_id, user.id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))

@api_router.delete("/{message_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_message(
    message_id: int,
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> None:
    user = get_current_user(token, db)
    try:
        message_service.delete_message(db, message_id, user.id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))

@api_router.get("/unread/count")
async def get_unread_count(
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str, Depends(oauth2_scheme)],
) -> dict:
    user = get_current_user(token, db)
    count = message_service.get_unread_count(db, user.id)
    return {"count": count}

