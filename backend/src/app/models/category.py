from sqlalchemy import Column, Integer, String
from sqlalchemy.orm import relationship

from app.core.database import Base 

class Category(Base):
    __tablename__ = 'categories'

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), unique=True, index=True, nullable=False)
    
    # A category can have many auctions
    auctions = relationship("Auction", back_populates="category")
