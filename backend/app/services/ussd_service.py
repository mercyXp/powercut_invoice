import re
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation

from fastapi import HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.business import Business
from app.models.buyer import Buyer
from app.models.invoice import Invoice
from app.models.ussd import UssdSession
from app.schemas.invoice import InvoiceCreate, InvoiceItemInput
from app.services.audit_service import record_audit
from app.services.invoice_service import (
    calculate_line_items,
    create_invoice_record,
    get_default_tax_rate,
)
from app.services.sms_service import format_zmw

TPIN_PATTERN = re.compile(r"^[A-Za-z0-9-]{6,20}$")


def normalize_phone(phone: str) -> str:
    digits = re.sub(r"[^0-9]", "", phone or "")
    if digits.startswith("260") and len(digits) >= 12:
        return "+" + digits
    if digits.startswith("0") and len(digits) == 10:
        return "+260" + digits[1:]
    if len(digits) == 9:
        return "+260" + digits
    return (phone or "").strip()


def _welcome_screen() -> str:
    return (
        "POWERCUT INVOICE\n"
        "Welcome to PowerCut Invoice.\n\n"
        "1. Create Invoice\n"
        "2. Check Invoice Status\n"
        "3. View Recent Invoices\n"
        "4. Exit"
    )


def _render_summary(db: Session, session_data: dict) -> str:
    biz_name = session_data.get("business_name", "Business")
    buyer_name = session_data.get("buyer_name", "Buyer")
    buyer_tpin = session_data.get("buyer_tpin", "-")
    raw_items = session_data.get("items", [])

    item_inputs = [
        InvoiceItemInput(
            description=it["description"],
            quantity=Decimal(str(it["quantity"])),
            unit_price=Decimal(str(it["unit_price"])),
        )
        for it in raw_items
    ]
    tax_rate = get_default_tax_rate(db)
    computed, subtotal, tax_amount, total_amount = calculate_line_items(item_inputs, tax_rate)

    lines = [
        "INVOICE SUMMARY",
        f"Seller: {biz_name}",
        f"Buyer: {buyer_name}",
        f"TPIN: {buyer_tpin} (Demo)",
        "---",
    ]
    for idx, item in enumerate(computed, start=1):
        lines.append(
            f"{idx}. {item['description']} x{item['quantity']} @ {format_zmw(item['unit_price'])}"
        )
    lines.extend(
        [
            "---",
            f"Subtotal: {format_zmw(subtotal)}",
            f"Tax ({(tax_rate * Decimal('100')):.0f}% sample): {format_zmw(tax_amount)}",
            f"Total: {format_zmw(total_amount)}",
            "",
            "Confirm invoice request?",
            "1. Confirm",
            "2. Go Back",
            "3. Cancel",
        ]
    )
    return "\n".join(lines)


def start_ussd_session(
    db: Session,
    *,
    phone_number: str,
    user_id: uuid.UUID | None = None,
    ip_address: str | None = None,
) -> tuple[UssdSession, str]:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(seconds=settings.USSD_SESSION_TIMEOUT_SECONDS)
    session_ref = f"USSD-{now.strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:6].upper()}"

    screen = _welcome_screen()
    sess = UssdSession(
        session_reference=session_ref,
        phone_number=normalize_phone(phone_number),
        current_state="WELCOME",
        session_data={
            "items": [],
            "screen_text": screen,
            "is_terminal": False,
            "expect_input": True,
        },
        status="ACTIVE",
        expires_at=expires_at,
    )
    db.add(sess)
    db.flush()

    record_audit(
        db,
        user_id=user_id,
        action="USSD_SESSION_STARTED",
        entity_type="ussd_session",
        entity_id=str(sess.id),
        metadata={"session_reference": session_ref, "phone_number": sess.phone_number},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(sess)
    return sess, screen


def _set_response(
    sess: UssdSession,
    *,
    state: str,
    screen: str,
    status_val: str = "ACTIVE",
    expect_input: bool = True,
    is_terminal: bool = False,
    data_updates: dict | None = None,
) -> None:
    data = dict(sess.session_data or {})
    if data_updates:
        data.update(data_updates)
    data["screen_text"] = screen
    data["expect_input"] = expect_input
    data["is_terminal"] = is_terminal
    sess.current_state = state
    sess.status = status_val
    sess.session_data = data


def _lookup_business_by_phone(db: Session, raw_phone: str) -> Business | None:
    normalized = normalize_phone(raw_phone)
    biz = db.scalar(
        select(Business).where(Business.phone_number == normalized, Business.is_active.is_(True))
    )
    if biz:
        return biz
    digits_target = re.sub(r"[^0-9]", "", raw_phone or "")[-9:]
    if len(digits_target) == 9:
        candidates = db.scalars(select(Business).where(Business.is_active.is_(True))).all()
        for candidate in candidates:
            if re.sub(r"[^0-9]", "", candidate.phone_number)[-9:] == digits_target:
                return candidate
    return None


def handle_ussd_input(
    db: Session,
    *,
    session_id: uuid.UUID,
    raw_input: str,
    user_id: uuid.UUID | None = None,
    ip_address: str | None = None,
) -> UssdSession:
    sess = db.get(UssdSession, session_id)
    if not sess:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="USSD session not found.")

    now = datetime.now(timezone.utc)
    if sess.status == "ACTIVE" and sess.expires_at <= now:
        _set_response(
            sess,
            state="EXPIRED",
            screen="Session timed out due to inactivity.\nPlease dial *384*724# again to start a new session.",
            status_val="EXPIRED",
            expect_input=False,
            is_terminal=True,
        )
        db.commit()
        db.refresh(sess)
        return sess

    if sess.status != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"USSD session is {sess.status.lower()} and cannot accept further input.",
        )

    settings = get_settings()
    sess.expires_at = now + timedelta(seconds=settings.USSD_SESSION_TIMEOUT_SECONDS)

    text = (raw_input or "").strip()
    state = sess.current_state
    data = dict(sess.session_data or {})

    # Global cancel keyword
    if text.upper() == "CANCEL":
        _set_response(
            sess,
            state="CANCELLED",
            screen="PowerCut Invoice session cancelled.\nThank you for using PowerCut Invoice.",
            status_val="CANCELLED",
            expect_input=False,
            is_terminal=True,
        )
        db.commit()
        db.refresh(sess)
        return sess

    if state == "WELCOME":
        if text == "1":
            _set_response(
                sess,
                state="BUSINESS_PHONE",
                screen="Enter your registered business phone number:\n(e.g. +260971000001 or 0971000001)\n\n0. Back",
            )
        elif text == "2":
            _set_response(
                sess,
                state="CHECK_STATUS_REF",
                screen="Enter provisional invoice reference:\n(e.g. PCI-2026-000001)\n\n0. Back",
            )
        elif text == "3":
            _set_response(
                sess,
                state="RECENT_INVOICES_PHONE",
                screen="Enter your registered business phone number to view recent invoices:\n\n0. Back",
            )
        elif text == "4":
            _set_response(
                sess,
                state="EXIT",
                screen="Thank you for using PowerCut Invoice.\nDial again anytime.",
                status_val="COMPLETED",
                expect_input=False,
                is_terminal=True,
            )
        else:
            _set_response(
                sess,
                state="WELCOME",
                screen="Invalid selection. Choose 1-4.\n\n" + _welcome_screen(),
            )

    elif state == "BUSINESS_PHONE":
        if text == "0":
            _set_response(sess, state="WELCOME", screen=_welcome_screen())
        else:
            biz = _lookup_business_by_phone(db, text)
            if not biz:
                _set_response(
                    sess,
                    state="BUSINESS_PHONE",
                    screen=(
                        "No active business found for that phone number.\n"
                        "Demo numbers: 0971000001, 0972000002, 0973000003\n\n"
                        "Enter your registered business phone number:\n0. Back"
                    ),
                )
            else:
                sess.business_id = biz.id
                _set_response(
                    sess,
                    state="BUSINESS_CONFIRM",
                    screen=(
                        f"Business: {biz.business_name}\n"
                        f"TPIN: {biz.tpin} (Demo Data)\n\n"
                        "1. Continue\n"
                        "2. Cancel"
                    ),
                    data_updates={
                        "business_id": str(biz.id),
                        "business_name": biz.business_name,
                        "business_tpin": biz.tpin,
                    },
                )

    elif state == "BUSINESS_CONFIRM":
        if text == "1":
            _set_response(
                sess,
                state="BUYER_TPIN",
                screen="Enter buyer TPIN (6-20 alphanumeric chars):\n(Sample only - not verified against ZRA)\n\n0. Back",
            )
        elif text == "2":
            _set_response(
                sess,
                state="CANCELLED",
                screen="Invoice request cancelled.\nThank you for using PowerCut Invoice.",
                status_val="CANCELLED",
                expect_input=False,
                is_terminal=True,
            )
        else:
            _set_response(
                sess,
                state="BUSINESS_CONFIRM",
                screen=(
                    "Invalid option.\n"
                    f"Business: {data.get('business_name')}\n"
                    f"TPIN: {data.get('business_tpin')} (Demo Data)\n\n"
                    "1. Continue\n"
                    "2. Cancel"
                ),
            )

    elif state == "BUYER_TPIN":
        if text == "0":
            _set_response(
                sess,
                state="BUSINESS_PHONE",
                screen="Enter your registered business phone number:\n\n0. Back",
            )
        elif not TPIN_PATTERN.match(text):
            _set_response(
                sess,
                state="BUYER_TPIN",
                screen="Invalid TPIN format. Enter 6-20 letters/digits:\n\n0. Back",
            )
        else:
            tpin = text.upper()
            biz_id = uuid.UUID(data["business_id"])
            buyer = db.scalar(
                select(Buyer).where(Buyer.business_id == biz_id, Buyer.tpin == tpin)
            )
            if buyer:
                _set_response(
                    sess,
                    state="BUYER_CONFIRM",
                    screen=(
                        f"Buyer found in your directory:\n"
                        f"Name: {buyer.buyer_name}\n"
                        f"TPIN: {buyer.tpin} (Demo)\n\n"
                        "1. Continue\n"
                        "2. Change Buyer TPIN"
                    ),
                    data_updates={
                        "buyer_id": str(buyer.id),
                        "buyer_name": buyer.buyer_name,
                        "buyer_tpin": buyer.tpin,
                    },
                )
            else:
                _set_response(
                    sess,
                    state="BUYER_NAME",
                    screen=f"New Buyer TPIN: {tpin}\nEnter buyer full/business name:\n\n0. Back",
                    data_updates={"buyer_id": None, "buyer_tpin": tpin},
                )

    elif state == "BUYER_CONFIRM":
        if text == "1":
            _set_response(
                sess,
                state="ITEM_DESC",
                screen="Enter item description:\n(e.g. Cooking Oil 2L)\n\n0. Back",
            )
        elif text == "2" or text == "0":
            _set_response(
                sess,
                state="BUYER_TPIN",
                screen="Enter buyer TPIN (6-20 alphanumeric chars):\n\n0. Back",
            )
        else:
            _set_response(
                sess,
                state="BUYER_CONFIRM",
                screen=(
                    "Invalid selection.\n"
                    f"Buyer: {data.get('buyer_name')} ({data.get('buyer_tpin')})\n\n"
                    "1. Continue\n"
                    "2. Change Buyer TPIN"
                ),
            )

    elif state == "BUYER_NAME":
        if text == "0":
            _set_response(
                sess,
                state="BUYER_TPIN",
                screen="Enter buyer TPIN (6-20 alphanumeric chars):\n\n0. Back",
            )
        elif len(text) < 2 or len(text) > 180:
            _set_response(
                sess,
                state="BUYER_NAME",
                screen="Buyer name must be 2-180 characters.\nEnter buyer name:\n\n0. Back",
            )
        else:
            _set_response(
                sess,
                state="ITEM_DESC",
                screen="Enter item description:\n(e.g. Cooking Oil 2L)\n\n0. Back",
                data_updates={"buyer_name": text},
            )

    elif state == "ITEM_DESC":
        if text == "0":
            _set_response(
                sess,
                state="BUYER_TPIN",
                screen="Enter buyer TPIN (6-20 alphanumeric chars):\n\n0. Back",
            )
        elif len(text) < 1 or len(text) > 200:
            _set_response(
                sess,
                state="ITEM_DESC",
                screen="Please enter a valid item description (1-200 chars):\n\n0. Back",
            )
        else:
            _set_response(
                sess,
                state="ITEM_QTY",
                screen=f"Item: {text}\nEnter quantity:\n\n0. Back",
                data_updates={"draft_item": {"description": text}},
            )

    elif state == "ITEM_QTY":
        if text == "0":
            _set_response(
                sess,
                state="ITEM_DESC",
                screen="Enter item description:\n\n0. Back",
            )
        else:
            try:
                qty = Decimal(text)
                if qty <= 0 or qty > Decimal("999999"):
                    raise ValueError("Out of range")
                draft = dict(data.get("draft_item", {}))
                draft["quantity"] = str(qty)
                _set_response(
                    sess,
                    state="ITEM_PRICE",
                    screen=f"Item: {draft.get('description')}\nQty: {qty}\nEnter unit price in ZMW:\n\n0. Back",
                    data_updates={"draft_item": draft},
                )
            except (InvalidOperation, ValueError):
                _set_response(
                    sess,
                    state="ITEM_QTY",
                    screen="Invalid quantity. Enter a positive number (e.g. 2):\n\n0. Back",
                )

    elif state == "ITEM_PRICE":
        if text == "0":
            _set_response(
                sess,
                state="ITEM_QTY",
                screen="Enter quantity:\n\n0. Back",
            )
        else:
            try:
                price = Decimal(text)
                if price < 0 or price > Decimal("99999999"):
                    raise ValueError("Out of range")
                draft = dict(data.get("draft_item", {}))
                draft["unit_price"] = str(price)
                items = list(data.get("items", []))
                items.append(draft)
                _set_response(
                    sess,
                    state="ADD_ANOTHER",
                    screen=(
                        "Item added successfully.\n"
                        f"Items in invoice: {len(items)}\n\n"
                        "1. Add another item\n"
                        "2. Continue"
                    ),
                    data_updates={"items": items, "draft_item": None},
                )
            except (InvalidOperation, ValueError):
                _set_response(
                    sess,
                    state="ITEM_PRICE",
                    screen="Invalid price. Enter unit price in ZMW (e.g. 125.50):\n\n0. Back",
                )

    elif state == "ADD_ANOTHER":
        if text == "1":
            _set_response(
                sess,
                state="ITEM_DESC",
                screen="Enter next item description:\n\n0. Back",
            )
        elif text == "2":
            summary_screen = _render_summary(db, data)
            _set_response(sess, state="INVOICE_SUMMARY", screen=summary_screen)
        else:
            _set_response(
                sess,
                state="ADD_ANOTHER",
                screen="Invalid choice.\n\n1. Add another item\n2. Continue",
            )

    elif state == "INVOICE_SUMMARY":
        if text == "1":
            # Guard against duplicate submission in the same session
            existing_ref = data.get("provisional_reference")
            if existing_ref:
                _set_response(
                    sess,
                    state="SUCCESS",
                    screen=(
                        "Invoice request already recorded.\n"
                        f"Reference: {existing_ref}\n"
                        "Status: Pending synchronisation.\n"
                        "This reference is provisional and is not an official ZRA tax invoice number."
                    ),
                    status_val="COMPLETED",
                    expect_input=False,
                    is_terminal=True,
                )
            else:
                biz = db.get(Business, uuid.UUID(data["business_id"]))
                if not biz:
                    raise HTTPException(status_code=404, detail="Business no longer exists.")

                inv_payload = InvoiceCreate(
                    business_id=biz.id,
                    buyer_id=uuid.UUID(data["buyer_id"]) if data.get("buyer_id") else None,
                    buyer_name=data.get("buyer_name"),
                    buyer_tpin=data.get("buyer_tpin"),
                    buyer_phone=sess.phone_number if not data.get("buyer_id") else None,
                    payment_method="CASH",
                    channel="USSD",
                    confirm_immediately=True,
                    idempotency_key=f"ussd:{sess.session_reference}",
                    items=[
                        InvoiceItemInput(
                            description=it["description"],
                            quantity=Decimal(str(it["quantity"])),
                            unit_price=Decimal(str(it["unit_price"])),
                        )
                        for it in data.get("items", [])
                    ],
                )
                invoice = create_invoice_record(
                    db,
                    business=biz,
                    payload=inv_payload,
                    created_by_user_id=user_id,
                    ip_address=ip_address,
                )
                success_screen = (
                    "Invoice request recorded successfully.\n\n"
                    f"Reference: {invoice.provisional_reference}\n"
                    f"Total: {format_zmw(invoice.total_amount)}\n"
                    "Status: Pending synchronisation.\n\n"
                    "You will receive an SMS confirmation.\n"
                    "This reference is provisional and is not an official ZRA tax invoice number."
                )
                _set_response(
                    sess,
                    state="SUCCESS",
                    screen=success_screen,
                    status_val="COMPLETED",
                    expect_input=False,
                    is_terminal=True,
                    data_updates={
                        "provisional_reference": invoice.provisional_reference,
                        "created_invoice_id": str(invoice.id),
                    },
                )
        elif text == "2":
            _set_response(
                sess,
                state="ADD_ANOTHER",
                screen=(
                    f"Current items: {len(data.get('items', []))}\n\n"
                    "1. Add another item\n"
                    "2. Continue to summary"
                ),
            )
        elif text == "3":
            _set_response(
                sess,
                state="CANCELLED",
                screen="Invoice request cancelled.\nNo transaction was stored.",
                status_val="CANCELLED",
                expect_input=False,
                is_terminal=True,
            )
        else:
            _set_response(
                sess,
                state="INVOICE_SUMMARY",
                screen="Invalid option. Choose 1, 2, or 3.\n\n" + _render_summary(db, data),
            )

    elif state == "CHECK_STATUS_REF":
        if text == "0":
            _set_response(sess, state="WELCOME", screen=_welcome_screen())
        else:
            ref = text.strip().upper()
            inv = db.scalar(select(Invoice).where(Invoice.provisional_reference == ref))
            if not inv:
                _set_response(
                    sess,
                    state="CHECK_STATUS_REF",
                    screen=f"Reference '{ref}' not found.\nEnter provisional reference (e.g. PCI-2026-000001):\n\n0. Back",
                )
            else:
                last_sync = inv.last_sync_at.strftime("%Y-%m-%d %H:%M UTC") if inv.last_sync_at else "Not yet attempted"
                screen = (
                    "INVOICE STATUS\n"
                    f"Reference: {inv.provisional_reference}\n"
                    f"Date: {inv.created_at.strftime('%Y-%m-%d %H:%M')}\n"
                    f"Amount: {format_zmw(inv.total_amount)}\n"
                    f"Status: {inv.status}\n"
                    f"Last sync: {last_sync}\n\n"
                    "Note: Provisional reference only."
                )
                _set_response(
                    sess,
                    state="CHECK_STATUS_RESULT",
                    screen=screen,
                    status_val="COMPLETED",
                    expect_input=False,
                    is_terminal=True,
                )

    elif state == "RECENT_INVOICES_PHONE":
        if text == "0":
            _set_response(sess, state="WELCOME", screen=_welcome_screen())
        else:
            biz = _lookup_business_by_phone(db, text)
            if not biz:
                _set_response(
                    sess,
                    state="RECENT_INVOICES_PHONE",
                    screen="Business not found for that phone number.\nEnter registered business phone:\n\n0. Back",
                )
            else:
                recent = db.scalars(
                    select(Invoice)
                    .where(Invoice.business_id == biz.id)
                    .order_by(desc(Invoice.created_at))
                    .limit(5)
                ).all()
                if not recent:
                    lines = [f"RECENT INVOICES ({biz.business_name})", "No invoices found yet."]
                else:
                    lines = [f"RECENT INVOICES ({biz.business_name})"]
                    for idx, inv in enumerate(recent, start=1):
                        lines.append(
                            f"{idx}. {inv.provisional_reference} | {format_zmw(inv.total_amount)} | {inv.status}"
                        )
                _set_response(
                    sess,
                    state="RECENT_INVOICES_LIST",
                    screen="\n".join(lines),
                    status_val="COMPLETED",
                    expect_input=False,
                    is_terminal=True,
                )

    db.commit()
    db.refresh(sess)
    return sess


def cancel_ussd_session(db: Session, *, session_id: uuid.UUID) -> UssdSession:
    sess = db.get(UssdSession, session_id)
    if not sess:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="USSD session not found.")
    _set_response(
        sess,
        state="CANCELLED",
        screen="USSD session cancelled by user.",
        status_val="CANCELLED",
        expect_input=False,
        is_terminal=True,
    )
    db.commit()
    db.refresh(sess)
    return sess
