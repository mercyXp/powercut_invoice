import uuid
from collections import defaultdict
from decimal import Decimal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_business_user
from app.db.session import get_db
from app.models.invoice import Invoice
from app.models.user import User
from app.schemas.reports import (
    ChannelDistributionPoint,
    ReportOverviewOut,
    StatusDistributionPoint,
    TimeSeriesPoint,
)
from app.services.invoice_service import resolve_user_business

router = APIRouter(prefix="/reports", tags=["Reports"])


def _scoped_invoices(db: Session, user: User, business_id: uuid.UUID | None) -> list[Invoice]:
    query = select(Invoice)
    if user.role == "SYSTEM_ADMIN":
        if business_id:
            query = query.where(Invoice.business_id == business_id)
    else:
        biz = resolve_user_business(db, user, business_id)
        query = query.where(Invoice.business_id == biz.id)
    return list(db.scalars(query.order_by(Invoice.created_at.asc())).all())


@router.get("/overview", response_model=ReportOverviewOut)
def get_reports_overview(
    business_id: uuid.UUID | None = Query(default=None),
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> ReportOverviewOut:
    invoices = _scoped_invoices(db, current_user, business_id)

    total_value = sum((Decimal(inv.total_amount) for inv in invoices), Decimal("0.00"))
    status_counts: dict[str, int] = defaultdict(int)
    status_values: dict[str, Decimal] = defaultdict(lambda: Decimal("0.00"))
    channel_counts: dict[str, int] = defaultdict(int)
    channel_values: dict[str, Decimal] = defaultdict(lambda: Decimal("0.00"))
    daily_counts: dict[str, int] = defaultdict(int)
    daily_values: dict[str, Decimal] = defaultdict(lambda: Decimal("0.00"))

    for inv in invoices:
        status_counts[inv.status] += 1
        status_values[inv.status] += Decimal(inv.total_amount)
        channel_counts[inv.channel] += 1
        channel_values[inv.channel] += Decimal(inv.total_amount)
        day_key = inv.created_at.strftime("%Y-%m-%d")
        daily_counts[day_key] += 1
        daily_values[day_key] += Decimal(inv.total_amount)

    daily_series = [
        TimeSeriesPoint(date=day, invoice_count=daily_counts[day], total_value=daily_values[day])
        for day in sorted(daily_counts.keys())
    ]

    status_dist = [
        StatusDistributionPoint(status=st, count=cnt, total_value=status_values[st])
        for st, cnt in status_counts.items()
    ]
    channel_dist = [
        ChannelDistributionPoint(channel=ch, count=cnt, total_value=channel_values[ch])
        for ch, cnt in channel_counts.items()
    ]

    return ReportOverviewOut(
        total_invoices=len(invoices),
        total_invoice_value=total_value,
        pending_sync_count=status_counts.get("PENDING_SYNC", 0),
        synced_simulated_count=status_counts.get("SYNCED_SIMULATED", 0),
        rejected_count=status_counts.get("REJECTED", 0),
        draft_count=status_counts.get("DRAFT", 0),
        cancelled_count=status_counts.get("CANCELLED", 0),
        ussd_invoices_count=channel_counts.get("USSD", 0),
        web_invoices_count=channel_counts.get("WEB", 0),
        daily_series=daily_series,
        status_distribution=status_dist,
        channel_distribution=channel_dist,
    )


@router.get("/invoices", response_model=list[StatusDistributionPoint])
def get_invoice_status_report(
    business_id: uuid.UUID | None = Query(default=None),
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> list[StatusDistributionPoint]:
    return get_reports_overview(business_id=business_id, current_user=current_user, db=db).status_distribution


@router.get("/revenue", response_model=list[TimeSeriesPoint])
def get_revenue_report(
    business_id: uuid.UUID | None = Query(default=None),
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> list[TimeSeriesPoint]:
    return get_reports_overview(business_id=business_id, current_user=current_user, db=db).daily_series
