from datetime import datetime
from pydantic import BaseModel

class OrderBase(BaseModel):
    payment_status: str
    delivery_status: str


class OrderCreate(BaseModel):
    auction_id: int


class Order(OrderBase):
    id: int
    auction_id: int
    buyer_id: int
    seller_id: int
    winning_bid_amount: float
    created_at: datetime

    model_config = {"from_attributes": True}
