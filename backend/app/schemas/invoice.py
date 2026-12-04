import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class InvoiceItemInput(BaseModel):
    description: str = Field(min_length=1, max_length=255)
    quantity: Decimal = Field(gt=0, le=Decimal("999999"))
    unit_price: Decimal = Field(ge=0, le=Decimal("999999999"))
    tax_rate: Decimal | None = Field(default=None, ge=0, le=1)


class InvoiceItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    description: str
    quantity: Decimal
    unit_price: Decimal
    tax_rate: Decimal
    tax_amount: Decimal
    line_total: Decimal


class InvoiceCreate(BaseModel):
    business_id: uuid.UUID | None = None
    buyer_id: uuid.UUID | None = None
    buyer_name: str | None = Field(default=None, min_length=2, max_length=200)
    buyer_tpin: str | None = Field(default=None, min_length=6, max_length=20, pattern=r"^[A-Za-z0-9-]+$")
    buyer_phone: str | None = Field(default=None, max_length=32)
    payment_method: str | None = Field(default="CASH", max_length=32)
    notes: str | None = Field(default=None, max_length=1000)
    channel: str = Field(default="WEB", pattern=r"^(WEB|USSD)$")
    confirm_immediately: bool = True
    idempotency_key: str | None = Field(default=None, max_length=128)
    tax_code: str | None = Field(default=None, max_length=32)
    items: list[InvoiceItemInput] = Field(min_length=1, max_length=100)


class InvoiceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    business_id: uuid.UUID
    business_name: str | None = None
    business_tpin: str | None = None
    buyer_id: uuid.UUID
    buyer_name: str | None = None
    buyer_tpin: str | None = None
    provisional_reference: str
    channel: str
    status: str
    payment_method: str | None = None
    notes: str | None = None
    subtotal: Decimal
    tax_amount: Decimal
    total_amount: Decimal
    currency: str
    items_count: int = 0
    sync_attempts_count: int
    next_retry_at: datetime | None = None
    last_sync_at: datetime | None = None
    zra_reference: str | None = None
    rejection_code: str | None = None
    rejection_reason: str | None = None
    created_at: datetime
    updated_at: datetime
    confirmed_at: datetime | None = None


class SyncAttemptOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    attempt_number: int
    provider: str
    request_payload: dict
    response_payload: dict | None = None
    response_status: str
    error_code: str | None = None
    error_message: str | None = None
    attempted_at: datetime


class SmsBriefOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    recipient_name: str
    recipient_phone: str
    message: str
    provider: str
    status: str
    sent_at: datetime | None = None
    created_at: datetime


class AuditBriefOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID | None = None
    action: str
    entity_type: str
    entity_id: str
    metadata_json: dict
    ip_address: str | None = None
    created_at: datetime


class InvoiceDetailOut(InvoiceOut):
    business_address: str | None = None
    business_phone: str | None = None
    business_verification_status: str | None = None
    buyer_phone: str | None = None
    buyer_email: str | None = None
    items: list[InvoiceItemOut] = []
    sync_attempts: list[SyncAttemptOut] = []
    sms_notifications: list[SmsBriefOut] = []
    audit_logs: list[AuditBriefOut] = []


class InvoiceStatusOut(BaseModel):
    id: uuid.UUID
    provisional_reference: str
    status: str
    sync_attempts_count: int
    last_sync_at: datetime | None = None
    next_retry_at: datetime | None = None
    zra_reference: str | None = None
    rejection_code: str | None = None
    rejection_reason: str | None = None
    disclaimer: str


class InvoiceDocumentOut(BaseModel):
    document_title: str
    disclaimer_banner: str
    provisional_reference: str
    status: str
    channel: str
    payment_method: str | None = None
    currency: str
    subtotal: Decimal
    tax_amount: Decimal
    total_amount: Decimal
    created_at: datetime
    confirmed_at: datetime | None = None
    last_sync_at: datetime | None = None
    zra_reference: str | None = None
    business: dict
    buyer: dict
    items: list[InvoiceItemOut]
