from datetime import datetime
from pydantic import BaseModel, EmailStr

class AuctionSummary(BaseModel):
    id: int
    title: str
    current_bid: float

class UserBase(BaseModel):
    name: str | None = None
    email: EmailStr | None = None

class UserCreate(UserBase):
    # Must be required for creation
    name: str
    email: EmailStr
    password: str

class UserUpdate(UserBase):
	# All fields are optional for an update
	password: str | None = None
	profile_picture: str | None = None

class User(UserBase):
	id: int
	role: str
	rating: float
	profile_picture: str | None = None
	created_at: datetime
	last_updated_at: datetime

	model_config = {"from_attributes": True}
