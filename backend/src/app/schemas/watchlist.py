from datetime import datetime
from pydantic import BaseModel

class WatchlistAuction(BaseModel):
    id: int
    title: str
    current_bid: float
    end_time: datetime

    model_config = {"from_attributes": True}

class WatchlistCreate(BaseModel):
    auction_id: int 

class WatchlistItem(BaseModel):
    user_id: int
    auction_id: int
    created_at: datetime
    
    auction: WatchlistAuction | None = None

    model_config = {"from_attributes": True}
