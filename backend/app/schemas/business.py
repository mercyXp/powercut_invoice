import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class BusinessCreate(BaseModel):
    business_name: str = Field(min_length=2, max_length=200)
    business_type: str = Field(min_length=2, max_length=100)
    address: str = Field(min_length=3, max_length=300)
    phone_number: str = Field(min_length=7, max_length=32)
    email: EmailStr | None = None
    tpin: str = Field(min_length=6, max_length=20, pattern=r"^[A-Za-z0-9-]+$")


class BusinessUpdate(BaseModel):
    business_name: str | None = Field(default=None, min_length=2, max_length=200)
    business_type: str | None = Field(default=None, min_length=2, max_length=100)
    address: str | None = Field(default=None, min_length=3, max_length=300)
    phone_number: str | None = Field(default=None, min_length=7, max_length=32)
    email: EmailStr | None = None
    tpin: str | None = Field(default=None, min_length=6, max_length=20, pattern=r"^[A-Za-z0-9-]+$")


class BusinessOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    owner_id: uuid.UUID
    business_name: str
    business_type: str
    address: str
    phone_number: str
    email: str | None = None
    tpin: str
    verification_status: str
    is_active: bool
    created_at: datetime
    updated_at: datetime


class BusinessAdminOut(BusinessOut):
    owner_name: str | None = None
    owner_email: str | None = None
    invoice_count: int = 0


class BusinessStatusUpdate(BaseModel):
    is_active: bool


class UserAdminOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    email: str
    phone_number: str
    role: str
    is_active: bool
    onboarding_completed: bool
    created_at: datetime
    business_name: str | None = None


class UserAdminUpdate(BaseModel):
    role: str | None = Field(default=None, pattern=r"^(BUSINESS_OWNER|BUSINESS_OPERATOR|SYSTEM_ADMIN)$")
    is_active: bool | None = None
