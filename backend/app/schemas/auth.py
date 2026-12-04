import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    phone_number: str = Field(min_length=7, max_length=32)
    password: str = Field(min_length=8, max_length=128)
    business_name: str = Field(min_length=2, max_length=200)
    business_type: str = Field(min_length=2, max_length=100)
    address: str = Field(min_length=3, max_length=300)
    tpin: str = Field(min_length=6, max_length=20, pattern=r"^[A-Za-z0-9-]+$")


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class RefreshRequest(BaseModel):
    refresh_token: str


class BusinessSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    business_name: str
    business_type: str
    address: str
    phone_number: str
    email: str | None = None
    tpin: str
    verification_status: str
    is_active: bool


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    email: str
    phone_number: str
    role: str
    is_active: bool
    onboarding_completed: bool
    created_at: datetime
    business: BusinessSummary | None = None


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserOut


class UserProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    phone_number: str | None = Field(default=None, min_length=7, max_length=32)


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(min_length=1)
    new_password: str = Field(min_length=8, max_length=128)


class OnboardingUpdateRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    phone_number: str = Field(min_length=7, max_length=32)
    business_name: str = Field(min_length=2, max_length=200)
    business_type: str = Field(min_length=2, max_length=100)
    tpin: str = Field(min_length=6, max_length=20, pattern=r"^[A-Za-z0-9-]+$")
    address: str = Field(min_length=3, max_length=300)
    business_phone: str = Field(min_length=7, max_length=32)
    business_email: EmailStr | None = None
