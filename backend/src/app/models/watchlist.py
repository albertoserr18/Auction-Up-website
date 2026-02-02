from datetime import datetime, timezone
from sqlalchemy import Column, Integer, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base

class Watchlist(Base):
    __tablename__ = 'watchlist'

    # Composite Primary Key (User ID and Auction ID)
    user_id = Column(Integer, ForeignKey('users.id'), primary_key=True)
    auction_id = Column(Integer, ForeignKey('auctions.id'), primary_key=True)
    
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    
    # Relationships
    user = relationship("User", back_populates="watchlist")
    auction = relationship("Auction", back_populates="watchlist_entries")
