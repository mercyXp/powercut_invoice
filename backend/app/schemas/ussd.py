import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class UssdStartRequest(BaseModel):
    phone_number: str = Field(default="+260971000001", min_length=5, max_length=32)


class UssdInputRequest(BaseModel):
    input: str = Field(max_length=200)


class UssdSessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    session_reference: str
    phone_number: str
    business_id: uuid.UUID | None = None
    current_state: str
    status: str
    screen_text: str
    expect_input: bool = True
    is_terminal: bool = False
    provisional_reference: str | None = None
    created_invoice_id: uuid.UUID | None = None
    session_data: dict
    expires_at: datetime
    updated_at: datetime
