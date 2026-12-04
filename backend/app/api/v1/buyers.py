import math
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_client_ip, require_business_user
from app.db.session import get_db
from app.models.buyer import Buyer
from app.models.invoice import Invoice
from app.models.user import User
from app.schemas.buyer import BuyerCreate, BuyerOut, BuyerUpdate
from app.schemas.common import MessageResponse, PaginatedResponse
from app.services.audit_service import record_audit
from app.services.invoice_service import resolve_user_business

router = APIRouter(prefix="/buyers", tags=["Buyers"])


@router.get("", response_model=PaginatedResponse[BuyerOut])
def list_buyers(
    search: str | None = Query(default=None),
    business_id: uuid.UUID | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[BuyerOut]:
    biz = resolve_user_business(db, current_user, business_id)
    query = select(Buyer).where(Buyer.business_id == biz.id)
    count_query = select(func.count(Buyer.id)).where(Buyer.business_id == biz.id)

    if search:
        term = f"%{search.strip()}%"
        cond = or_(Buyer.buyer_name.ilike(term), Buyer.tpin.ilike(term), Buyer.phone_number.ilike(term))
        query = query.where(cond)
        count_query = count_query.where(cond)

    total = db.scalar(count_query) or 0
    rows = db.scalars(
        query.order_by(Buyer.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()
    total_pages = max(1, math.ceil(total / page_size))

    return PaginatedResponse(
        items=[BuyerOut.model_validate(b) for b in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.post("", response_model=BuyerOut, status_code=status.HTTP_201_CREATED)
def create_buyer(
    payload: BuyerCreate,
    request: Request,
    business_id: uuid.UUID | None = Query(default=None),
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> BuyerOut:
    biz = resolve_user_business(db, current_user, business_id)
    tpin = payload.tpin.strip().upper()
    if db.scalar(select(Buyer).where(Buyer.business_id == biz.id, Buyer.tpin == tpin)):
        raise HTTPException(
            status_code=400, detail="A buyer with this TPIN already exists for your business."
        )

    buyer = Buyer(
        business_id=biz.id,
        buyer_name=payload.buyer_name.strip(),
        tpin=tpin,
        phone_number=payload.phone_number.strip() if payload.phone_number else None,
        email=payload.email,
    )
    db.add(buyer)
    db.flush()

    record_audit(
        db,
        user_id=current_user.id,
        business_id=biz.id,
        action="BUYER_CREATED",
        entity_type="buyer",
        entity_id=str(buyer.id),
        metadata={"buyer_name": buyer.buyer_name, "tpin": buyer.tpin},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(buyer)
    return BuyerOut.model_validate(buyer)


def _get_owned_buyer(db: Session, user: User, buyer_id: uuid.UUID) -> Buyer:
    buyer = db.get(Buyer, buyer_id)
    if not buyer:
        raise HTTPException(status_code=404, detail="Buyer not found.")
    resolve_user_business(db, user, buyer.business_id)
    return buyer


@router.get("/{buyer_id}", response_model=BuyerOut)
def get_buyer(
    buyer_id: uuid.UUID,
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> BuyerOut:
    buyer = _get_owned_buyer(db, current_user, buyer_id)
    return BuyerOut.model_validate(buyer)


@router.patch("/{buyer_id}", response_model=BuyerOut)
def update_buyer(
    buyer_id: uuid.UUID,
    payload: BuyerUpdate,
    request: Request,
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> BuyerOut:
    buyer = _get_owned_buyer(db, current_user, buyer_id)
    if payload.buyer_name is not None:
        buyer.buyer_name = payload.buyer_name.strip()
    if payload.tpin is not None:
        new_tpin = payload.tpin.strip().upper()
        conflict = db.scalar(
            select(Buyer).where(
                Buyer.business_id == buyer.business_id,
                Buyer.tpin == new_tpin,
                Buyer.id != buyer.id,
            )
        )
        if conflict:
            raise HTTPException(status_code=400, detail="Another buyer already uses this TPIN.")
        buyer.tpin = new_tpin
    if payload.phone_number is not None:
        buyer.phone_number = payload.phone_number.strip() or None
    if payload.email is not None:
        buyer.email = payload.email

    record_audit(
        db,
        user_id=current_user.id,
        business_id=buyer.business_id,
        action="BUYER_UPDATED",
        entity_type="buyer",
        entity_id=str(buyer.id),
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(buyer)
    return BuyerOut.model_validate(buyer)


@router.delete("/{buyer_id}", response_model=MessageResponse)
def delete_buyer(
    buyer_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    buyer = _get_owned_buyer(db, current_user, buyer_id)
    has_invoices = db.scalar(select(func.count(Invoice.id)).where(Invoice.buyer_id == buyer.id)) or 0
    if has_invoices > 0:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete a buyer that already has recorded invoice requests.",
        )

    biz_id = buyer.business_id
    db.delete(buyer)
    record_audit(
        db,
        user_id=current_user.id,
        business_id=biz_id,
        action="BUYER_DELETED",
        entity_type="buyer",
        entity_id=str(buyer_id),
        ip_address=get_client_ip(request),
    )
    db.commit()
    return MessageResponse(message="Buyer deleted successfully.")
