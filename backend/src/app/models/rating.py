from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base

class Rating(Base):
    __tablename__ = 'ratings'
    
    id = Column(Integer, primary_key=True, index=True)
    
    # Foreign Keys: defining the user doing the rating and the user being rated
    rater_id = Column(Integer, ForeignKey('users.id'), nullable=False)
    rated_user_id = Column(Integer, ForeignKey('users.id'), nullable=False)
    
    # Data
    rating = Column(Integer, nullable=False) # 1 to 5 stars
    comment = Column(String)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    
    # Relationships (watch out for ambiguity)
    rater = relationship("User", foreign_keys=[rater_id], back_populates="ratings_given")
    rated_user = relationship("User", foreign_keys=[rated_user_id], back_populates="ratings_received")
    
    @property
    def rater_user_id(self) -> int:
        """Alias for rater_id to match API schema."""
        return self.rater_id