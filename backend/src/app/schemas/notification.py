from datetime import datetime
from pydantic import BaseModel

class NotificationBase(BaseModel):
    message: str
    type: str | None = None
    related_auction_id: int | None = None

class NotificationCreate(NotificationBase):
    user_id: int
    
class Notification(NotificationBase):
    id: int
    user_id: int
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}
