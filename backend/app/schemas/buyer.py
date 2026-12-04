import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class BuyerCreate(BaseModel):
    buyer_name: str = Field(min_length=2, max_length=200)
    tpin: str = Field(min_length=6, max_length=20, pattern=r"^[A-Za-z0-9-]+$")
    phone_number: str | None = Field(default=None, max_length=32)
    email: EmailStr | None = None


class BuyerUpdate(BaseModel):
    buyer_name: str | None = Field(default=None, min_length=2, max_length=200)
    tpin: str | None = Field(default=None, min_length=6, max_length=20, pattern=r"^[A-Za-z0-9-]+$")
    phone_number: str | None = Field(default=None, max_length=32)
    email: EmailStr | None = None


class BuyerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    business_id: uuid.UUID
    buyer_name: str
    tpin: str
    phone_number: str | None = None
    email: str | None = None
    created_at: datetime
