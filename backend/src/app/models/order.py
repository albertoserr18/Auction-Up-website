from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, Float, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base

class Order(Base):
    __tablename__ = 'orders'

    id = Column(Integer, primary_key=True, index=True)
    
    # Unique Foreign Keys
    auction_id = Column(Integer, ForeignKey('auctions.id'), unique=True, nullable=False)
    buyer_id = Column(Integer, ForeignKey('users.id'), nullable=False)
    
    final_amount = Column(Float, nullable=False)
    
    payment_status = Column(String(20), default="pending") # pending, paid, failed, refunded
    delivery_status = Column(String(20), default="processing") # processing, shipped, delivered
    
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    # Relationships
    auction = relationship("Auction", uselist=False, back_populates="order")
    buyer = relationship("User", back_populates="orders")
