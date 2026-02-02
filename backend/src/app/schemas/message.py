from datetime import datetime
from pydantic import BaseModel

class MessageBase(BaseModel):
    subject: str | None = None
    content: str

class MessageCreate(MessageBase):
    recipient_id: int

class Message(MessageBase):
    id: int
    sender_id: int
    recipient_id: int
    is_read: bool
    created_at: datetime
    
    # Include sender and recipient info
    sender_name: str | None = None
    recipient_name: str | None = None
    
    model_config = {"from_attributes": True}

