import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class SyncStatusOut(BaseModel):
    zra_simulator_available: bool
    simulation_mode: str
    provider: str
    pending_count: int
    synced_count: int
    rejected_count: int
    failed_attempts_count: int
    last_sync_at: datetime | None = None
    is_simulated: bool = True
    notice: str


class SyncServiceToggleRequest(BaseModel):
    available: bool
    simulation_mode: str | None = Field(
        default=None,
        pattern=r"^(NORMAL|FORCE_ACCEPT|FORCE_REJECT|FORCE_TEMP_FAILURE)$",
    )


class SyncProcessRequest(BaseModel):
    invoice_id: uuid.UUID | None = None
    force_retry: bool = False


class SyncProcessResult(BaseModel):
    processed_count: int
    accepted_count: int
    rejected_count: int
    temp_failure_count: int
    skipped_unavailable: bool
    results: list[dict]


class TaxConfigOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    code: str
    label: str
    rate: Decimal
    is_default: bool
    is_active: bool
    notes: str | None = None
    updated_at: datetime


class TaxConfigCreate(BaseModel):
    code: str = Field(min_length=2, max_length=32, pattern=r"^[A-Za-z0-9_]+$")
    label: str = Field(min_length=2, max_length=150)
    rate: Decimal = Field(ge=0, le=1)
    is_default: bool = False
    is_active: bool = True
    notes: str | None = Field(default=None, max_length=300)


class TaxConfigUpdate(BaseModel):
    label: str | None = Field(default=None, min_length=2, max_length=150)
    rate: Decimal | None = Field(default=None, ge=0, le=1)
    is_default: bool | None = None
    is_active: bool | None = None
    notes: str | None = Field(default=None, max_length=300)


class AdminDashboardOut(BaseModel):
    registered_businesses: int
    registered_users: int
    total_invoices: int
    pending_sync_count: int
    synced_simulated_count: int
    rejected_count: int
    total_invoice_value: Decimal
    failed_attempts_count: int
    zra_simulator_available: bool
    simulation_mode: str
    last_sync_at: datetime | None = None


class SystemHealthOut(BaseModel):
    api_status: str
    database_status: str
    ussd_simulator_status: str
    sms_simulator_status: str
    zra_simulator_status: str
    zra_simulator_available: bool
    simulation_mode: str
    background_worker_enabled: bool
    last_sync_at: datetime | None = None
    pending_queue_depth: int
    disclaimer: str


class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID | None = None
    actor_name: str | None = None
    actor_email: str | None = None
    business_id: uuid.UUID | None = None
    action: str
    entity_type: str
    entity_id: str
    metadata_json: dict
    ip_address: str | None = None
    created_at: datetime


class DemoModeScenarioRequest(BaseModel):
    scenario: str = Field(pattern=r"^(NORMAL|OUTAGE|REJECTION|TEMP_FAILURE)$")
