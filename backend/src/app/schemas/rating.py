from datetime import datetime
from pydantic import BaseModel, Field

class RaterUser(BaseModel):
    id: int
    name: str

    model_config = {"from_attributes": True}

class RatingBase(BaseModel):
    rating: int = Field(ge=1, le=5, description="Rating must be between 1 and 5 stars.")
    comment: str | None = None

class RatingCreate(RatingBase):
    rated_user_id: int

class Rating(RatingBase):
    id: int
    rater_user_id: int  # Now available as property on model
    rated_user_id: int
    created_at: datetime

    rater: RaterUser | None = None

    model_config = {"from_attributes": True}
