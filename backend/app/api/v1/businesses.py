import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_client_ip, get_current_user, require_owner_or_admin
from app.db.session import get_db
from app.models.business import Business, BusinessMember
from app.models.user import User
from app.schemas.business import BusinessCreate, BusinessOut, BusinessUpdate
from app.services.audit_service import record_audit
from app.services.invoice_service import resolve_user_business
from app.services.ussd_service import normalize_phone

router = APIRouter(prefix="/businesses", tags=["Businesses"])


@router.get("", response_model=list[BusinessOut])
def list_my_businesses(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[BusinessOut]:
    if current_user.role == "SYSTEM_ADMIN":
        rows = db.scalars(select(Business).order_by(Business.created_at.desc())).all()
        return [BusinessOut.model_validate(b) for b in rows]

    owned = db.scalars(select(Business).where(Business.owner_id == current_user.id)).all()
    member_ids = db.scalars(
        select(BusinessMember.business_id).where(BusinessMember.user_id == current_user.id)
    ).all()
    member_biz = (
        db.scalars(select(Business).where(Business.id.in_(member_ids))).all() if member_ids else []
    )
    by_id = {b.id: b for b in [*owned, *member_biz]}
    return [BusinessOut.model_validate(b) for b in by_id.values()]


@router.post("", response_model=BusinessOut, status_code=status.HTTP_201_CREATED)
def create_business(
    payload: BusinessCreate,
    request: Request,
    current_user: User = Depends(require_owner_or_admin),
    db: Session = Depends(get_db),
) -> BusinessOut:
    phone = normalize_phone(payload.phone_number)
    if db.scalar(select(Business).where(Business.phone_number == phone)):
        raise HTTPException(status_code=400, detail="Business phone number is already registered.")

    biz = Business(
        owner_id=current_user.id,
        business_name=payload.business_name.strip(),
        business_type=payload.business_type.strip(),
        address=payload.address.strip(),
        phone_number=phone,
        email=payload.email,
        tpin=payload.tpin.strip().upper(),
        verification_status="UNVERIFIED_PROTOTYPE",
        is_active=True,
    )
    db.add(biz)
    db.flush()
    db.add(BusinessMember(business_id=biz.id, user_id=current_user.id, assigned_role="OWNER"))

    record_audit(
        db,
        user_id=current_user.id,
        business_id=biz.id,
        action="BUSINESS_CREATED",
        entity_type="business",
        entity_id=str(biz.id),
        metadata={"business_name": biz.business_name},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(biz)
    return BusinessOut.model_validate(biz)


@router.get("/{business_id}", response_model=BusinessOut)
def get_business(
    business_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BusinessOut:
    biz = resolve_user_business(db, current_user, business_id)
    return BusinessOut.model_validate(biz)


@router.patch("/{business_id}", response_model=BusinessOut)
def update_business(
    business_id: uuid.UUID,
    payload: BusinessUpdate,
    request: Request,
    current_user: User = Depends(require_owner_or_admin),
    db: Session = Depends(get_db),
) -> BusinessOut:
    biz = resolve_user_business(db, current_user, business_id)
    if current_user.role != "SYSTEM_ADMIN" and biz.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the business owner can update settings.")

    if payload.business_name is not None:
        biz.business_name = payload.business_name.strip()
    if payload.business_type is not None:
        biz.business_type = payload.business_type.strip()
    if payload.address is not None:
        biz.address = payload.address.strip()
    if payload.phone_number is not None:
        normalized = normalize_phone(payload.phone_number)
        conflict = db.scalar(
            select(Business).where(Business.phone_number == normalized, Business.id != biz.id)
        )
        if conflict:
            raise HTTPException(status_code=400, detail="Phone number already assigned to another business.")
        biz.phone_number = normalized
    if payload.email is not None:
        biz.email = payload.email
    if payload.tpin is not None:
        biz.tpin = payload.tpin.strip().upper()

    record_audit(
        db,
        user_id=current_user.id,
        business_id=biz.id,
        action="BUSINESS_UPDATED",
        entity_type="business",
        entity_id=str(biz.id),
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(biz)
    return BusinessOut.model_validate(biz)
