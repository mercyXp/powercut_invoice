import math
import uuid
from datetime import datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_client_ip, require_business_user
from app.core.rate_limit import rate_limit_sensitive
from app.db.session import get_db
from app.models.audit_settings import AuditLog
from app.models.buyer import Buyer
from app.models.invoice import Invoice
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.invoice import (
    AuditBriefOut,
    InvoiceCreate,
    InvoiceDetailOut,
    InvoiceDocumentOut,
    InvoiceItemOut,
    InvoiceOut,
    InvoiceStatusOut,
    SmsBriefOut,
    SyncAttemptOut,
)
from app.services.invoice_service import (
    confirm_draft_invoice,
    create_invoice_record,
    resolve_user_business,
)

router = APIRouter(prefix="/invoices", tags=["Invoices"])


def _to_invoice_out(inv: Invoice) -> InvoiceOut:
    return InvoiceOut(
        id=inv.id,
        business_id=inv.business_id,
        business_name=inv.business.business_name if inv.business else None,
        business_tpin=inv.business.tpin if inv.business else None,
        buyer_id=inv.buyer_id,
        buyer_name=inv.buyer.buyer_name if inv.buyer else None,
        buyer_tpin=inv.buyer.tpin if inv.buyer else None,
        provisional_reference=inv.provisional_reference,
        channel=inv.channel,
        status=inv.status,
        payment_method=inv.payment_method,
        notes=inv.notes,
        subtotal=inv.subtotal,
        tax_amount=inv.tax_amount,
        total_amount=inv.total_amount,
        currency=inv.currency,
        items_count=len(inv.items) if inv.items is not None else 0,
        sync_attempts_count=inv.sync_attempts_count,
        next_retry_at=inv.next_retry_at,
        last_sync_at=inv.last_sync_at,
        zra_reference=inv.zra_reference,
        rejection_code=inv.rejection_code,
        rejection_reason=inv.rejection_reason,
        created_at=inv.created_at,
        updated_at=inv.updated_at,
        confirmed_at=inv.confirmed_at,
    )


def _get_accessible_invoice(db: Session, user: User, invoice_id: uuid.UUID) -> Invoice:
    inv = db.scalar(
        select(Invoice)
        .options(
            joinedload(Invoice.items),
            joinedload(Invoice.buyer),
            joinedload(Invoice.business),
            joinedload(Invoice.sync_attempts),
            joinedload(Invoice.sms_notifications),
        )
        .where(Invoice.id == invoice_id)
    )
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice request not found.")
    if user.role != "SYSTEM_ADMIN":
        resolve_user_business(db, user, inv.business_id)
    return inv


@router.get("", response_model=PaginatedResponse[InvoiceOut])
def list_invoices(
    search: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    channel: str | None = Query(default=None),
    buyer_id: uuid.UUID | None = Query(default=None),
    business_id: uuid.UUID | None = Query(default=None),
    date_from: datetime | None = Query(default=None),
    date_to: datetime | None = Query(default=None),
    min_amount: Decimal | None = Query(default=None),
    max_amount: Decimal | None = Query(default=None),
    sort_by: str = Query(default="created_at", pattern=r"^(created_at|total_amount|status|provisional_reference)$"),
    sort_dir: str = Query(default="desc", pattern=r"^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[InvoiceOut]:
    query = select(Invoice).join(Buyer, Invoice.buyer_id == Buyer.id)
    count_query = select(func.count(Invoice.id)).join(Buyer, Invoice.buyer_id == Buyer.id)

    if current_user.role == "SYSTEM_ADMIN":
        if business_id:
            query = query.where(Invoice.business_id == business_id)
            count_query = count_query.where(Invoice.business_id == business_id)
    else:
        biz = resolve_user_business(db, current_user, business_id)
        query = query.where(Invoice.business_id == biz.id)
        count_query = count_query.where(Invoice.business_id == biz.id)

    if search:
        term = f"%{search.strip()}%"
        cond = or_(
            Invoice.provisional_reference.ilike(term),
            Buyer.buyer_name.ilike(term),
            Buyer.tpin.ilike(term),
        )
        query = query.where(cond)
        count_query = count_query.where(cond)

    if status_filter:
        query = query.where(Invoice.status == status_filter)
        count_query = count_query.where(Invoice.status == status_filter)
    if channel:
        query = query.where(Invoice.channel == channel)
        count_query = count_query.where(Invoice.channel == channel)
    if buyer_id:
        query = query.where(Invoice.buyer_id == buyer_id)
        count_query = count_query.where(Invoice.buyer_id == buyer_id)
    if date_from:
        query = query.where(Invoice.created_at >= date_from)
        count_query = count_query.where(Invoice.created_at >= date_from)
    if date_to:
        query = query.where(Invoice.created_at <= date_to)
        count_query = count_query.where(Invoice.created_at <= date_to)
    if min_amount is not None:
        query = query.where(Invoice.total_amount >= min_amount)
        count_query = count_query.where(Invoice.total_amount >= min_amount)
    if max_amount is not None:
        query = query.where(Invoice.total_amount <= max_amount)
        count_query = count_query.where(Invoice.total_amount <= max_amount)

    sort_col = {
        "created_at": Invoice.created_at,
        "total_amount": Invoice.total_amount,
        "status": Invoice.status,
        "provisional_reference": Invoice.provisional_reference,
    }[sort_by]
    order_clause = asc(sort_col) if sort_dir == "asc" else desc(sort_col)

    total = db.scalar(count_query) or 0
    rows = (
        db.scalars(
            query.options(
                joinedload(Invoice.items),
                joinedload(Invoice.buyer),
                joinedload(Invoice.business),
            )
            .order_by(order_clause)
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .all()
    )
    total_pages = max(1, math.ceil(total / page_size))

    return PaginatedResponse(
        items=[_to_invoice_out(inv) for inv in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.post(
    "",
    response_model=InvoiceDetailOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit_sensitive)],
)
def create_invoice(
    payload: InvoiceCreate,
    request: Request,
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> InvoiceDetailOut:
    biz = resolve_user_business(db, current_user, payload.business_id)
    invoice = create_invoice_record(
        db,
        business=biz,
        payload=payload,
        created_by_user_id=current_user.id,
        ip_address=get_client_ip(request),
    )
    return get_invoice_detail(invoice.id, current_user=current_user, db=db)


@router.get("/{invoice_id}", response_model=InvoiceDetailOut)
def get_invoice_detail(
    invoice_id: uuid.UUID,
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> InvoiceDetailOut:
    inv = _get_accessible_invoice(db, current_user, invoice_id)
    audits = db.scalars(
        select(AuditLog)
        .where(AuditLog.entity_type == "invoice", AuditLog.entity_id == str(inv.id))
        .order_by(AuditLog.created_at.desc())
    ).all()

    base = _to_invoice_out(inv).model_dump()
    return InvoiceDetailOut(
        **base,
        business_address=inv.business.address if inv.business else None,
        business_phone=inv.business.phone_number if inv.business else None,
        business_verification_status=inv.business.verification_status if inv.business else None,
        buyer_phone=inv.buyer.phone_number if inv.buyer else None,
        buyer_email=inv.buyer.email if inv.buyer else None,
        items=[InvoiceItemOut.model_validate(i) for i in inv.items],
        sync_attempts=[SyncAttemptOut.model_validate(a) for a in inv.sync_attempts],
        sms_notifications=[SmsBriefOut.model_validate(s) for s in inv.sms_notifications],
        audit_logs=[AuditBriefOut.model_validate(a) for a in audits],
    )


@router.post("/{invoice_id}/confirm", response_model=InvoiceOut)
def confirm_invoice(
    invoice_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> InvoiceOut:
    inv = _get_accessible_invoice(db, current_user, invoice_id)
    updated = confirm_draft_invoice(
        db, invoice=inv, user_id=current_user.id, ip_address=get_client_ip(request)
    )
    return _to_invoice_out(updated)


@router.get("/{invoice_id}/status", response_model=InvoiceStatusOut)
def get_invoice_status(
    invoice_id: uuid.UUID,
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> InvoiceStatusOut:
    inv = _get_accessible_invoice(db, current_user, invoice_id)
    return InvoiceStatusOut(
        id=inv.id,
        provisional_reference=inv.provisional_reference,
        status=inv.status,
        sync_attempts_count=inv.sync_attempts_count,
        last_sync_at=inv.last_sync_at,
        next_retry_at=inv.next_retry_at,
        zra_reference=inv.zra_reference,
        rejection_code=inv.rejection_code,
        rejection_reason=inv.rejection_reason,
        disclaimer="Provisional invoice request reference only. Not an official ZRA tax invoice.",
    )


@router.get("/{invoice_id}/document", response_model=InvoiceDocumentOut)
def get_invoice_document(
    invoice_id: uuid.UUID,
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> InvoiceDocumentOut:
    inv = _get_accessible_invoice(db, current_user, invoice_id)
    return InvoiceDocumentOut(
        document_title="PROVISIONAL INVOICE REQUEST",
        disclaimer_banner="PROVISIONAL INVOICE REQUEST — NOT AN OFFICIAL ZRA TAX INVOICE",
        provisional_reference=inv.provisional_reference,
        status=inv.status,
        channel=inv.channel,
        payment_method=inv.payment_method,
        currency=inv.currency,
        subtotal=inv.subtotal,
        tax_amount=inv.tax_amount,
        total_amount=inv.total_amount,
        created_at=inv.created_at,
        confirmed_at=inv.confirmed_at,
        last_sync_at=inv.last_sync_at,
        zra_reference=inv.zra_reference,
        business={
            "business_name": inv.business.business_name,
            "tpin": inv.business.tpin,
            "address": inv.business.address,
            "phone_number": inv.business.phone_number,
            "email": inv.business.email,
            "verification_status": inv.business.verification_status,
        },
        buyer={
            "buyer_name": inv.buyer.buyer_name,
            "tpin": inv.buyer.tpin,
            "phone_number": inv.buyer.phone_number,
            "email": inv.buyer.email,
        },
        items=[InvoiceItemOut.model_validate(i) for i in inv.items],
    )
