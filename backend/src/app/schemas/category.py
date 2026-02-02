from pydantic import BaseModel

class CategoryBase(BaseModel):
    name: str

class CategoryCreate(CategoryBase):
    pass

class CategoryUpdate(CategoryBase):
    # Only the name can be updated
    name: str | None = None

class Category(CategoryBase):
    id: int

    model_config = {"from_attributes": True}
