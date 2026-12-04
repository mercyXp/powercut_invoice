import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class SmsOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    invoice_id: uuid.UUID | None = None
    invoice_reference: str | None = None
    business_id: uuid.UUID | None = None
    recipient_name: str
    recipient_phone: str
    message: str
    provider: str
    status: str
    sent_at: datetime | None = None
    error_message: str | None = None
    created_at: datetime
