from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base

class Notification(Base):
    __tablename__ = 'notifications'

    id = Column(Integer, primary_key=True, index=True)
    
    # Foreign Key to the user who receives the notification
    user_id = Column(Integer, ForeignKey('users.id'), nullable=False)
    
    message = Column(String, nullable=False)
    type = Column(String(50), nullable=True)  # 'bid_outbid', 'bid_won', 'bid_lost', 'auction_ended', etc.
    related_auction_id = Column(Integer, ForeignKey('auctions.id'), nullable=True)
    
    # 0 for unread, 1 for read
    is_read = Column(Integer, default=0)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    # A notification belongs to one User
    user = relationship("User", back_populates="notifications")