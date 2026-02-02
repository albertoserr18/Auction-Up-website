"""
WebSocket manager for real-time updates
"""
from typing import Dict, Set
from fastapi import WebSocket, WebSocketDisconnect
import json
from datetime import datetime, timezone


class ConnectionManager:
    """Manages WebSocket connections and broadcasts messages"""
    
    def __init__(self):
        # Store active connections: {websocket: user_id}
        self.active_connections: Dict[WebSocket, int | None] = {}
        # Store connections by auction: {auction_id: {websocket1, websocket2, ...}}
        self.auction_connections: Dict[int, Set[WebSocket]] = {}
    
    async def connect(self, websocket: WebSocket, user_id: int | None = None):
        """Accept a new WebSocket connection"""
        await websocket.accept()
        self.active_connections[websocket] = user_id
        print(f"WebSocket connected. Total connections: {len(self.active_connections)}")
    
    def disconnect(self, websocket: WebSocket):
        """Remove a WebSocket connection"""
        if websocket in self.active_connections:
            user_id = self.active_connections.pop(websocket)
            print(f"WebSocket disconnected. Total connections: {len(self.active_connections)}")
        
        # Remove from all auction subscriptions
        for auction_id in list(self.auction_connections.keys()):
            self.auction_connections[auction_id].discard(websocket)
            if not self.auction_connections[auction_id]:
                del self.auction_connections[auction_id]
    
    async def subscribe_to_auction(self, websocket: WebSocket, auction_id: int):
        """Subscribe a connection to updates for a specific auction"""
        if auction_id not in self.auction_connections:
            self.auction_connections[auction_id] = set()
        self.auction_connections[auction_id].add(websocket)
        print(f"Subscribed to auction {auction_id}. Total subscribers: {len(self.auction_connections[auction_id])}")
    
    async def unsubscribe_from_auction(self, websocket: WebSocket, auction_id: int):
        """Unsubscribe a connection from updates for a specific auction"""
        if auction_id in self.auction_connections:
            self.auction_connections[auction_id].discard(websocket)
            if not self.auction_connections[auction_id]:
                del self.auction_connections[auction_id]
    
    async def send_personal_message(self, message: dict, websocket: WebSocket):
        """Send a message to a specific connection"""
        try:
            await websocket.send_json(message)
        except Exception as e:
            print(f"Error sending personal message: {e}")
            self.disconnect(websocket)
    
    async def broadcast(self, message: dict, exclude: WebSocket | None = None):
        """Broadcast a message to all connected clients"""
        disconnected = []
        for connection in self.active_connections:
            if connection != exclude:
                try:
                    await connection.send_json(message)
                except Exception as e:
                    print(f"Error broadcasting to connection: {e}")
                    disconnected.append(connection)
        
        # Clean up disconnected connections
        for conn in disconnected:
            self.disconnect(conn)
    
    async def broadcast_to_auction(self, auction_id: int, message: dict):
        """Broadcast a message to all connections subscribed to a specific auction"""
        if auction_id not in self.auction_connections:
            return
        
        disconnected = []
        for connection in self.auction_connections[auction_id]:
            try:
                await connection.send_json(message)
            except Exception as e:
                print(f"Error broadcasting to auction {auction_id}: {e}")
                disconnected.append(connection)
        
        # Clean up disconnected connections
        for conn in disconnected:
            self.disconnect(conn)
    
    def format_event(self, event_type: str, data: dict) -> dict:
        """Format an event message"""
        return {
            "type": event_type,
            "data": data,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }


# Global instance
manager = ConnectionManager()

