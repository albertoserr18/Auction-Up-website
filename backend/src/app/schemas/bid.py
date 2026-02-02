from datetime import datetime
from pydantic import BaseModel

from app.schemas.user import User

class BidderUser(BaseModel):
    id: int
    name: str

    model_config = {"from_attributes": True}

class BidBase(BaseModel):
    amount: float

class BidCreate(BidBase):
    pass 

class Bid(BidBase):
    id: int
    auction_id: int
    bidder_id: int
    created_at: datetime

    bidder: BidderUser | None = None
    
    model_config = {"from_attributes": True}
