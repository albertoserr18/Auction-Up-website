"""
WebSocket routes for real-time updates
"""
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from sqlalchemy.orm import Session
from app.core.websocket import manager
from app.core.database import get_db
from app.core.dependencies import get_current_user_optional

api_router = APIRouter(
    prefix="/ws",
    tags=["WebSocket"],
)


@api_router.websocket("/")
async def websocket_endpoint(
    websocket: WebSocket,
    token: str | None = Query(None),
):
    """
    WebSocket endpoint for real-time updates.
    Clients can subscribe to:
    - All auctions (general updates)
    - Specific auction (bid updates, status changes)
    
    Message format from client:
    {
        "action": "subscribe" | "unsubscribe",
        "auction_id": <int> (optional, for auction-specific updates)
    }
    """
    user_id = None
    
    # Try to authenticate if token is provided
    if token:
        try:
            # Create a database session for authentication
            from app.core.database import SessionLocal
            db = SessionLocal()
            try:
                user = get_current_user_optional(token, db)
                if user:
                    user_id = user.id
            finally:
                db.close()
        except Exception as e:
            print(f"WebSocket auth error: {e}")
            # Continue without auth - allow anonymous connections
    
    await manager.connect(websocket, user_id)
    
    try:
        while True:
            # Receive message from client
            data = await websocket.receive_json()
            action = data.get("action")
            
            if action == "subscribe":
                auction_id = data.get("auction_id")
                if auction_id:
                    await manager.subscribe_to_auction(websocket, auction_id)
                    await manager.send_personal_message(
                        manager.format_event("subscribed", {"auction_id": auction_id}),
                        websocket
                    )
                else:
                    # Subscribe to all auctions (already connected)
                    await manager.send_personal_message(
                        manager.format_event("subscribed", {"scope": "all"}),
                        websocket
                    )
            
            elif action == "unsubscribe":
                auction_id = data.get("auction_id")
                if auction_id:
                    await manager.unsubscribe_from_auction(websocket, auction_id)
                    await manager.send_personal_message(
                        manager.format_event("unsubscribed", {"auction_id": auction_id}),
                        websocket
                    )
            
            elif action == "ping":
                await manager.send_personal_message(
                    manager.format_event("pong", {}),
                    websocket
                )
    
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        print(f"WebSocket error: {e}")
        manager.disconnect(websocket)

