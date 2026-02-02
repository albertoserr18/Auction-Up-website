from datetime import datetime
from pydantic import BaseModel
from typing import List

class AuctionUser(BaseModel):
    id: int
    name: str
    rating: float
    profile_picture: str | None = None
    
    model_config = {"from_attributes": True}

class AuctionCategory(BaseModel):
    id: int
    name: str

    model_config = {"from_attributes": True}

class AuctionBase(BaseModel):
    title: str
    description: str | None = None
    location: str | None = None
    starting_bid: float
    reserve_price: float | None = None
    end_time: datetime
    images: List[str] = [] # List of image URLs

class AuctionCreate(AuctionBase):
    category_id: int
    
class AuctionUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    location: str | None = None
    end_time: datetime | None = None
    images: List[str] | None = None

class Auction(AuctionBase):
    id: int
    seller_id: int
    category_id: int
    current_bid: float
    status: str
    created_at: datetime
    last_updated_at: datetime
    
    seller: AuctionUser | None = None
    category: AuctionCategory | None = None
    
    model_config = {"from_attributes": True}
