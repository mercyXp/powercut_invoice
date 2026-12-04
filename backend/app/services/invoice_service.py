import uuid
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP

from fastapi import HTTPException, status
from sqlalchemy import select, text
from sqlalchemy.orm import Session, joinedload

from app.models.audit_settings import TaxConfiguration
from app.models.business import Business, BusinessMember
from app.models.buyer import Buyer
from app.models.invoice import Invoice, InvoiceItem
from app.models.user import User
from app.schemas.invoice import InvoiceCreate, InvoiceItemInput
from app.services.audit_service import record_audit
from app.services.sms_service import notify_invoice_recorded

TWO_PLACES = Decimal("0.01")
FOUR_PLACES = Decimal("0.0001")


def round_money(value: Decimal) -> Decimal:
    return value.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def allocate_provisional_reference(db: Session, year: int | None = None) -> str:
    """
    Concurrency-safe allocation of unique sequential provisional invoice references
    using PostgreSQL atomic UPSERT on invoice_reference_counters.
    Format: PCI-YYYY-000001
    """
    target_year = year or datetime.now(timezone.utc).year
    stmt = text(
        """
        INSERT INTO invoice_reference_counters (year, last_seq)
        VALUES (:year, 1)
        ON CONFLICT (year)
        DO UPDATE SET last_seq = invoice_reference_counters.last_seq + 1
        RETURNING last_seq
        """
    )
    seq = db.execute(stmt, {"year": target_year}).scalar_one()
    return f"PCI-{target_year}-{seq:06d}"


def get_default_tax_rate(db: Session, tax_code: str | None = None) -> Decimal:
    if tax_code:
        cfg = db.scalar(
            select(TaxConfiguration).where(
                TaxConfiguration.code == tax_code, TaxConfiguration.is_active.is_(True)
            )
        )
        if not cfg:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Tax configuration '{tax_code}' not found or inactive.",
            )
        return Decimal(cfg.rate)

    default_cfg = db.scalar(
        select(TaxConfiguration)
        .where(TaxConfiguration.is_default.is_(True), TaxConfiguration.is_active.is_(True))
        .limit(1)
    )
    if default_cfg:
        return Decimal(default_cfg.rate)
    return Decimal("0.1600")


def calculate_line_items(
    items_input: list[InvoiceItemInput],
    default_tax_rate: Decimal,
) -> tuple[list[dict], Decimal, Decimal, Decimal]:
    """Calculate item and invoice totals strictly using Decimal arithmetic."""
    computed_items: list[dict] = []
    subtotal = Decimal("0.00")
    total_tax = Decimal("0.00")

    for item in items_input:
        qty = Decimal(item.quantity)
        unit_price = round_money(Decimal(item.unit_price))
        tax_rate = (
            Decimal(item.tax_rate).quantize(FOUR_PLACES, rounding=ROUND_HALF_UP)
            if item.tax_rate is not None
            else default_tax_rate
        )
        line_net = round_money(qty * unit_price)
        line_tax = round_money(line_net * tax_rate)
        line_total = round_money(line_net + line_tax)

        subtotal += line_net
        total_tax += line_tax

        computed_items.append(
            {
                "description": item.description.strip(),
                "quantity": qty,
                "unit_price": unit_price,
                "tax_rate": tax_rate,
                "tax_amount": line_tax,
                "line_total": line_total,
            }
        )

    subtotal = round_money(subtotal)
    total_tax = round_money(total_tax)
    grand_total = round_money(subtotal + total_tax)
    return computed_items, subtotal, total_tax, grand_total


def resolve_user_business(db: Session, user: User, business_id: uuid.UUID | None = None) -> Business:
    """Resolve and verify access to the user's business (or any business if SYSTEM_ADMIN)."""
    if user.role == "SYSTEM_ADMIN":
        if business_id:
            biz = db.get(Business, business_id)
        else:
            biz = db.scalar(select(Business).order_by(Business.created_at).limit(1))
        if not biz:
            raise HTTPException(status_code=404, detail="Business not found.")
        return biz

    owned = db.scalars(select(Business).where(Business.owner_id == user.id)).all()
    member_biz_ids = db.scalars(
        select(BusinessMember.business_id).where(BusinessMember.user_id == user.id)
    ).all()
    allowed_ids = {b.id for b in owned} | set(member_biz_ids)

    if not allowed_ids:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No business is associated with this account.",
        )

    if business_id:
        if business_id not in allowed_ids:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this business.",
            )
        biz = db.get(Business, business_id)
    else:
        biz = owned[0] if owned else db.get(Business, next(iter(allowed_ids)))

    if not biz:
        raise HTTPException(status_code=404, detail="Business not found.")
    return biz


def create_invoice_record(
    db: Session,
    *,
    business: Business,
    payload: InvoiceCreate,
    created_by_user_id: uuid.UUID | None,
    ip_address: str | None = None,
) -> Invoice:
    """Create a provisional invoice with items, idempotency protection, audit log, and SMS."""
    if payload.idempotency_key:
        existing = db.scalar(
            select(Invoice)
            .options(joinedload(Invoice.items), joinedload(Invoice.buyer), joinedload(Invoice.business))
            .where(Invoice.idempotency_key == payload.idempotency_key)
        )
        if existing:
            return existing

    # Resolve or create buyer under this business
    buyer: Buyer | None = None
    if payload.buyer_id:
        buyer = db.get(Buyer, payload.buyer_id)
        if not buyer or buyer.business_id != business.id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Buyer not found for this business.",
            )
    else:
        if not payload.buyer_tpin or not payload.buyer_name:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Provide either buyer_id or both buyer_name and buyer_tpin.",
            )
        normalized_tpin = payload.buyer_tpin.strip().upper()
        buyer = db.scalar(
            select(Buyer).where(Buyer.business_id == business.id, Buyer.tpin == normalized_tpin)
        )
        if not buyer:
            buyer = Buyer(
                business_id=business.id,
                buyer_name=payload.buyer_name.strip(),
                tpin=normalized_tpin,
                phone_number=payload.buyer_phone.strip() if payload.buyer_phone else None,
            )
            db.add(buyer)
            db.flush()

    default_rate = get_default_tax_rate(db, payload.tax_code)
    computed_items, subtotal, tax_amount, total_amount = calculate_line_items(
        payload.items, default_rate
    )

    provisional_ref = allocate_provisional_reference(db)
    now = datetime.now(timezone.utc)
    initial_status = "PENDING_SYNC" if payload.confirm_immediately else "DRAFT"

    invoice = Invoice(
        business_id=business.id,
        buyer_id=buyer.id,
        provisional_reference=provisional_ref,
        channel=payload.channel,
        status=initial_status,
        payment_method=payload.payment_method,
        notes=payload.notes,
        subtotal=subtotal,
        tax_amount=tax_amount,
        total_amount=total_amount,
        currency="ZMW",
        created_by=created_by_user_id,
        idempotency_key=payload.idempotency_key,
        confirmed_at=now if payload.confirm_immediately else None,
    )
    db.add(invoice)
    db.flush()

    for item_data in computed_items:
        db.add(InvoiceItem(invoice_id=invoice.id, **item_data))
    db.flush()

    record_audit(
        db,
        user_id=created_by_user_id,
        business_id=business.id,
        action="INVOICE_CREATED",
        entity_type="invoice",
        entity_id=str(invoice.id),
        metadata={
            "provisional_reference": invoice.provisional_reference,
            "channel": invoice.channel,
            "status": invoice.status,
            "total_amount": str(invoice.total_amount),
        },
        ip_address=ip_address,
    )

    if payload.confirm_immediately:
        record_audit(
            db,
            user_id=created_by_user_id,
            business_id=business.id,
            action="INVOICE_CONFIRMED",
            entity_type="invoice",
            entity_id=str(invoice.id),
            metadata={"provisional_reference": invoice.provisional_reference},
            ip_address=ip_address,
        )
        notify_invoice_recorded(db, invoice=invoice, business=business, buyer=buyer)

    db.commit()
    return db.scalar(
        select(Invoice)
        .options(joinedload(Invoice.items), joinedload(Invoice.buyer), joinedload(Invoice.business))
        .where(Invoice.id == invoice.id)
    )  # type: ignore[return-value]


def confirm_draft_invoice(
    db: Session,
    *,
    invoice: Invoice,
    user_id: uuid.UUID | None,
    ip_address: str | None = None,
) -> Invoice:
    if invoice.status == "PENDING_SYNC":
        return invoice
    if invoice.status != "DRAFT":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot confirm invoice in status '{invoice.status}'.",
        )
    invoice.status = "PENDING_SYNC"
    invoice.confirmed_at = datetime.now(timezone.utc)
    db.flush()

    record_audit(
        db,
        user_id=user_id,
        business_id=invoice.business_id,
        action="INVOICE_CONFIRMED",
        entity_type="invoice",
        entity_id=str(invoice.id),
        metadata={"provisional_reference": invoice.provisional_reference},
        ip_address=ip_address,
    )
    notify_invoice_recorded(
        db,
        invoice=invoice,
        business=invoice.business,
        buyer=invoice.buyer,
    )
    db.commit()
    db.refresh(invoice)
    return invoice
