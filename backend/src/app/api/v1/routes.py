from fastapi import APIRouter

# Import the individual routers that are defined/will define
from app.routes import user  # Contains /auth routes
from app.routes import category  # Will contain /categories routes
from app.routes import auction  # Contains auction routes
from app.routes import bid  # Contains bid routes
from app.routes import rating  # Contains rating routes
from app.routes import watchlist  # Contains watchlist routes
from app.routes import order  # Contains order routes
from app.routes import notification  # Contains notification routes
from app.routes import message  # Contains message routes
from app.routes import websocket  # Contains WebSocket routes
 

api_router = APIRouter(prefix="/api")

# Include all individual router modules
api_router.include_router(user.api_router)
# Include user_router directly so /api/users routes work
from app.routes.user import user_router
api_router.include_router(user_router)
api_router.include_router(category.api_router)
api_router.include_router(auction.api_router)
api_router.include_router(bid.api_router)
api_router.include_router(rating.api_router)
api_router.include_router(watchlist.api_router)
api_router.include_router(order.api_router)
api_router.include_router(notification.api_router)
api_router.include_router(message.api_router)
api_router.include_router(websocket.api_router)