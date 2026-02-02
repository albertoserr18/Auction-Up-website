from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, Float
from sqlalchemy.orm import relationship

from app.core.database import Base 

class User(Base):
    __tablename__ = 'users'

    # Primary Fields
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(120), unique=True, index=True, nullable=False)
    
    # Storing the hashed password instead of the plain password
    hashed_password = Column(String, nullable=False) 
    
    # Functional Fields
    role = Column(String(10), default="user", nullable=False) # 'user' or 'admin'
    rating = Column(Float, default=0.0)
    profile_picture = Column(String, nullable=True) # URL or base64 string for profile picture
    
    # Timestamp Fields
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    last_updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    # Relationships
    auctions = relationship("Auction", back_populates="seller")
    bids = relationship("Bid", back_populates="bidder")
    ratings_given = relationship("Rating", foreign_keys="[Rating.rater_id]", back_populates="rater")
    ratings_received = relationship("Rating", foreign_keys="[Rating.rated_user_id]", back_populates="rated_user")
    watchlist = relationship("Watchlist", back_populates="user")
    orders = relationship("Order", back_populates="buyer")
    notifications = relationship("Notification", back_populates="user")
    sent_messages = relationship("Message", foreign_keys="[Message.sender_id]", back_populates="sender")
    received_messages = relationship("Message", foreign_keys="[Message.recipient_id]", back_populates="recipient")
