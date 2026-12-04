import uuid
from decimal import Decimal

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.business import Business
from app.models.buyer import Buyer
from app.models.invoice import Invoice
from app.models.sync_sms import SmsNotification
from app.providers.sms_provider import SimulatedSmsGatewayProvider, SmsGatewayProvider


def get_sms_provider() -> SmsGatewayProvider:
    settings = get_settings()
    if settings.SMS_PROVIDER == "simulated":
        return SimulatedSmsGatewayProvider()
    return SimulatedSmsGatewayProvider()


def format_zmw(amount: Decimal) -> str:
    return f"ZMW {amount:,.2f}"


def create_and_dispatch_sms(
    db: Session,
    *,
    recipient_name: str,
    recipient_phone: str,
    message: str,
    invoice_id: uuid.UUID | None = None,
    business_id: uuid.UUID | None = None,
) -> SmsNotification:
    provider = get_sms_provider()
    sms = SmsNotification(
        invoice_id=invoice_id,
        business_id=business_id,
        recipient_name=recipient_name,
        recipient_phone=recipient_phone,
        message=message,
        provider=provider.provider_name,
        status="QUEUED",
    )
    db.add(sms)
    db.flush()

    result = provider.send_sms(recipient_phone, message)
    sms.status = result.status
    sms.sent_at = result.sent_at
    sms.error_message = result.error_message
    db.flush()
    return sms


def notify_invoice_recorded(
    db: Session,
    *,
    invoice: Invoice,
    business: Business,
    buyer: Buyer,
) -> list[SmsNotification]:
    """Create seller and buyer SMS notifications when an invoice request is submitted."""
    notifications: list[SmsNotification] = []
    amount_str = format_zmw(invoice.total_amount)

    seller_msg = (
        f"PowerCut Invoice:\n"
        f"Your invoice request {invoice.provisional_reference} has been recorded.\n"
        f"Amount: {amount_str}\n"
        f"Status: Pending synchronisation.\n"
        f"This is a provisional reference, not an official ZRA tax invoice."
    )
    notifications.append(
        create_and_dispatch_sms(
            db,
            recipient_name=business.business_name,
            recipient_phone=business.phone_number,
            message=seller_msg,
            invoice_id=invoice.id,
            business_id=business.id,
        )
    )

    if buyer.phone_number:
        buyer_msg = (
            f"PowerCut Invoice:\n"
            f"An invoice request has been recorded for your transaction.\n"
            f"Reference: {invoice.provisional_reference}\n"
            f"Amount: {amount_str}\n"
            f"Status: Pending synchronisation.\n"
            f"Provisional reference only (not an official ZRA tax invoice)."
        )
        notifications.append(
            create_and_dispatch_sms(
                db,
                recipient_name=buyer.buyer_name,
                recipient_phone=buyer.phone_number,
                message=buyer_msg,
                invoice_id=invoice.id,
                business_id=business.id,
            )
        )

    return notifications


def notify_invoice_sync_result(
    db: Session,
    *,
    invoice: Invoice,
    business: Business,
    outcome: str,
    reason: str | None = None,
) -> SmsNotification:
    """Create seller SMS notification when simulated ZRA sync completes or fails."""
    if outcome == "ACCEPTED_SIMULATED":
        msg = (
            f"PowerCut Invoice:\n"
            f"Your invoice request {invoice.provisional_reference} was accepted by the "
            f"demonstration ZRA simulator (Ref: {invoice.zra_reference}).\n"
            f"This does not represent official ZRA acceptance."
        )
    elif outcome == "REJECTED_SIMULATED":
        msg = (
            f"PowerCut Invoice:\n"
            f"Your invoice request {invoice.provisional_reference} was rejected by the "
            f"demonstration ZRA simulator.\n"
            f"Reason: {reason or 'Validation error'}"
        )
    else:
        msg = (
            f"PowerCut Invoice:\n"
            f"Synchronisation attempt for {invoice.provisional_reference} encountered a "
            f"temporary failure and remains queued for retry.\n"
            f"Detail: {reason or 'Temporary connectivity failure'}"
        )

    return create_and_dispatch_sms(
        db,
        recipient_name=business.business_name,
        recipient_phone=business.phone_number,
        message=msg,
        invoice_id=invoice.id,
        business_id=business.id,
    )


def retry_sms_notification(db: Session, sms: SmsNotification) -> SmsNotification:
    provider = get_sms_provider()
    result = provider.send_sms(sms.recipient_phone, sms.message)
    sms.status = result.status
    sms.sent_at = result.sent_at
    sms.error_message = result.error_message
    db.flush()
    return sms
