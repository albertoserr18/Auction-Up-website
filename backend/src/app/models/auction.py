from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, Float, ForeignKey, JSON
from sqlalchemy.orm import relationship

from app.core.database import Base 

class Auction(Base):
    __tablename__ = 'auctions'

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    description = Column(String)
    location = Column(String(255), nullable=True)
    
    seller_id = Column(Integer, ForeignKey('users.id'), nullable=False)
    category_id = Column(Integer, ForeignKey('categories.id'), nullable=False)

    starting_bid = Column(Float, nullable=False)
    current_bid = Column(Float, default=0.0)
    reserve_price = Column(Float, default=0.0)
    end_time = Column(DateTime, nullable=False)
    status = Column(String(20), default="active", nullable=False)
    images = Column(JSON) 
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    last_updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    # Relationships
    seller = relationship("User", back_populates="auctions")
    category = relationship("Category", back_populates="auctions")
    bids = relationship("Bid", back_populates="auction", order_by="desc(Bid.amount)")
    watchlist_entries = relationship("Watchlist", back_populates="auction")
    order = relationship("Order", uselist=False, back_populates="auction")
