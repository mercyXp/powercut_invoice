import math
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_client_ip, require_business_user
from app.db.session import get_db
from app.models.invoice import Invoice
from app.models.sync_sms import SmsNotification
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.sms import SmsOut
from app.services.audit_service import record_audit
from app.services.invoice_service import resolve_user_business
from app.services.sms_service import retry_sms_notification

router = APIRouter(prefix="/sms", tags=["SMS Notifications"])


def _to_sms_out(db: Session, sms: SmsNotification) -> SmsOut:
    inv_ref = None
    if sms.invoice_id:
        inv_ref = db.scalar(
            select(Invoice.provisional_reference).where(Invoice.id == sms.invoice_id)
        )
    return SmsOut(
        id=sms.id,
        invoice_id=sms.invoice_id,
        invoice_reference=inv_ref,
        business_id=sms.business_id,
        recipient_name=sms.recipient_name,
        recipient_phone=sms.recipient_phone,
        message=sms.message,
        provider=sms.provider,
        status=sms.status,
        sent_at=sms.sent_at,
        error_message=sms.error_message,
        created_at=sms.created_at,
    )


@router.get("", response_model=PaginatedResponse[SmsOut])
def list_sms(
    search: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    business_id: uuid.UUID | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[SmsOut]:
    query = select(SmsNotification)
    count_query = select(func.count(SmsNotification.id))

    if current_user.role == "SYSTEM_ADMIN":
        if business_id:
            query = query.where(SmsNotification.business_id == business_id)
            count_query = count_query.where(SmsNotification.business_id == business_id)
    else:
        biz = resolve_user_business(db, current_user, business_id)
        query = query.where(SmsNotification.business_id == biz.id)
        count_query = count_query.where(SmsNotification.business_id == biz.id)

    if search:
        term = f"%{search.strip()}%"
        cond = or_(
            SmsNotification.recipient_name.ilike(term),
            SmsNotification.recipient_phone.ilike(term),
            SmsNotification.message.ilike(term),
        )
        query = query.where(cond)
        count_query = count_query.where(cond)

    if status_filter:
        query = query.where(SmsNotification.status == status_filter)
        count_query = count_query.where(SmsNotification.status == status_filter)

    total = db.scalar(count_query) or 0
    rows = db.scalars(
        query.order_by(SmsNotification.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    total_pages = max(1, math.ceil(total / page_size))

    return PaginatedResponse(
        items=[_to_sms_out(db, r) for r in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/{sms_id}", response_model=SmsOut)
def get_sms(
    sms_id: uuid.UUID,
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> SmsOut:
    sms = db.get(SmsNotification, sms_id)
    if not sms:
        raise HTTPException(status_code=404, detail="SMS notification not found.")
    if current_user.role != "SYSTEM_ADMIN" and sms.business_id:
        resolve_user_business(db, current_user, sms.business_id)
    return _to_sms_out(db, sms)


@router.post("/{sms_id}/retry", response_model=SmsOut)
def retry_sms(
    sms_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> SmsOut:
    sms = db.get(SmsNotification, sms_id)
    if not sms:
        raise HTTPException(status_code=404, detail="SMS notification not found.")
    if current_user.role != "SYSTEM_ADMIN" and sms.business_id:
        resolve_user_business(db, current_user, sms.business_id)

    updated = retry_sms_notification(db, sms)
    record_audit(
        db,
        user_id=current_user.id,
        business_id=sms.business_id,
        action="SMS_RETRY",
        entity_type="sms_notification",
        entity_id=str(sms.id),
        metadata={"status": updated.status},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(updated)
    return _to_sms_out(db, updated)
