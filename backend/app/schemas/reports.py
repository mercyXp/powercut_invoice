from decimal import Decimal

from pydantic import BaseModel


class TimeSeriesPoint(BaseModel):
    date: str
    invoice_count: int
    total_value: Decimal


class StatusDistributionPoint(BaseModel):
    status: str
    count: int
    total_value: Decimal


class ChannelDistributionPoint(BaseModel):
    channel: str
    count: int
    total_value: Decimal


class ReportOverviewOut(BaseModel):
    total_invoices: int
    total_invoice_value: Decimal
    pending_sync_count: int
    synced_simulated_count: int
    rejected_count: int
    draft_count: int
    cancelled_count: int
    ussd_invoices_count: int
    web_invoices_count: int
    daily_series: list[TimeSeriesPoint]
    status_distribution: list[StatusDistributionPoint]
    channel_distribution: list[ChannelDistributionPoint]
