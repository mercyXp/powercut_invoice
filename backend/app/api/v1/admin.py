import math
import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func, or_, select, text
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_client_ip, require_admin
from app.core.config import get_settings
from app.db.session import get_db
from app.models.audit_settings import AuditLog, TaxConfiguration
from app.models.business import Business
from app.models.buyer import Buyer
from app.models.invoice import Invoice
from app.models.sync_sms import SyncAttempt
from app.models.user import User
from app.schemas.admin import (
    AdminDashboardOut,
    AuditLogOut,
    DemoModeScenarioRequest,
    SyncProcessRequest,
    SyncProcessResult,
    SyncServiceToggleRequest,
    SyncStatusOut,
    SystemHealthOut,
    TaxConfigCreate,
    TaxConfigOut,
    TaxConfigUpdate,
)
from app.schemas.business import (
    BusinessAdminOut,
    BusinessStatusUpdate,
    UserAdminOut,
    UserAdminUpdate,
)
from app.schemas.common import PaginatedResponse
from app.schemas.invoice import InvoiceOut
from app.services.audit_service import record_audit
from app.services.sync_service import (
    get_simulator_config,
    get_sync_status_summary,
    process_pending_invoices,
    set_simulator_config,
)

router = APIRouter(prefix="/admin", tags=["Administration"])


@router.get("/dashboard", response_model=AdminDashboardOut)
def admin_dashboard(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminDashboardOut:
    sync_summary = get_sync_status_summary(db)
    registered_businesses = db.scalar(select(func.count(Business.id))) or 0
    registered_users = db.scalar(select(func.count(User.id))) or 0
    total_invoices = db.scalar(select(func.count(Invoice.id))) or 0
    total_value = db.scalar(select(func.coalesce(func.sum(Invoice.total_amount), 0))) or Decimal(
        "0.00"
    )

    return AdminDashboardOut(
        registered_businesses=registered_businesses,
        registered_users=registered_users,
        total_invoices=total_invoices,
        pending_sync_count=sync_summary["pending_count"],
        synced_simulated_count=sync_summary["synced_count"],
        rejected_count=sync_summary["rejected_count"],
        total_invoice_value=Decimal(total_value),
        failed_attempts_count=sync_summary["failed_attempts_count"],
        zra_simulator_available=sync_summary["zra_simulator_available"],
        simulation_mode=sync_summary["simulation_mode"],
        last_sync_at=sync_summary["last_sync_at"],
    )


@router.get("/businesses", response_model=PaginatedResponse[BusinessAdminOut])
def list_all_businesses(
    search: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> PaginatedResponse[BusinessAdminOut]:
    query = select(Business)
    count_query = select(func.count(Business.id))

    if search:
        term = f"%{search.strip()}%"
        cond = or_(
            Business.business_name.ilike(term),
            Business.tpin.ilike(term),
            Business.phone_number.ilike(term),
        )
        query = query.where(cond)
        count_query = count_query.where(cond)

    total = db.scalar(count_query) or 0
    rows = db.scalars(
        query.order_by(Business.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    items: list[BusinessAdminOut] = []
    for biz in rows:
        owner = db.get(User, biz.owner_id)
        inv_count = db.scalar(
            select(func.count(Invoice.id)).where(Invoice.business_id == biz.id)
        ) or 0
        items.append(
            BusinessAdminOut(
                id=biz.id,
                owner_id=biz.owner_id,
                business_name=biz.business_name,
                business_type=biz.business_type,
                address=biz.address,
                phone_number=biz.phone_number,
                email=biz.email,
                tpin=biz.tpin,
                verification_status=biz.verification_status,
                is_active=biz.is_active,
                created_at=biz.created_at,
                updated_at=biz.updated_at,
                owner_name=owner.full_name if owner else None,
                owner_email=owner.email if owner else None,
                invoice_count=inv_count,
            )
        )

    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=max(1, math.ceil(total / page_size)),
    )


@router.patch("/businesses/{business_id}/status", response_model=BusinessAdminOut)
def toggle_business_status(
    business_id: uuid.UUID,
    payload: BusinessStatusUpdate,
    request: Request,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> BusinessAdminOut:
    biz = db.get(Business, business_id)
    if not biz:
        raise HTTPException(status_code=404, detail="Business not found.")
    biz.is_active = payload.is_active
    record_audit(
        db,
        user_id=current_user.id,
        business_id=biz.id,
        action="ADMIN_BUSINESS_STATUS_UPDATED",
        entity_type="business",
        entity_id=str(biz.id),
        metadata={"is_active": payload.is_active},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(biz)
    owner = db.get(User, biz.owner_id)
    inv_count = db.scalar(select(func.count(Invoice.id)).where(Invoice.business_id == biz.id)) or 0
    return BusinessAdminOut(
        id=biz.id,
        owner_id=biz.owner_id,
        business_name=biz.business_name,
        business_type=biz.business_type,
        address=biz.address,
        phone_number=biz.phone_number,
        email=biz.email,
        tpin=biz.tpin,
        verification_status=biz.verification_status,
        is_active=biz.is_active,
        created_at=biz.created_at,
        updated_at=biz.updated_at,
        owner_name=owner.full_name if owner else None,
        owner_email=owner.email if owner else None,
        invoice_count=inv_count,
    )


@router.get("/users", response_model=PaginatedResponse[UserAdminOut])
def list_all_users(
    search: str | None = Query(default=None),
    role: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> PaginatedResponse[UserAdminOut]:
    query = select(User)
    count_query = select(func.count(User.id))

    if search:
        term = f"%{search.strip()}%"
        cond = or_(
            User.full_name.ilike(term),
            User.email.ilike(term),
            User.phone_number.ilike(term),
        )
        query = query.where(cond)
        count_query = count_query.where(cond)
    if role:
        query = query.where(User.role == role)
        count_query = count_query.where(User.role == role)

    total = db.scalar(count_query) or 0
    rows = db.scalars(
        query.order_by(User.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    items: list[UserAdminOut] = []
    for u in rows:
        biz = db.scalar(select(Business.business_name).where(Business.owner_id == u.id).limit(1))
        items.append(
            UserAdminOut(
                id=u.id,
                full_name=u.full_name,
                email=u.email,
                phone_number=u.phone_number,
                role=u.role,
                is_active=u.is_active,
                onboarding_completed=u.onboarding_completed,
                created_at=u.created_at,
                business_name=biz,
            )
        )

    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=max(1, math.ceil(total / page_size)),
    )


@router.patch("/users/{user_id}", response_model=UserAdminOut)
def update_user_admin(
    user_id: uuid.UUID,
    payload: UserAdminUpdate,
    request: Request,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> UserAdminOut:
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    if user.id == current_user.id and payload.is_active is False:
        raise HTTPException(status_code=400, detail="You cannot deactivate your own admin account.")

    if payload.role is not None:
        user.role = payload.role
    if payload.is_active is not None:
        user.is_active = payload.is_active

    record_audit(
        db,
        user_id=current_user.id,
        action="ADMIN_USER_UPDATED",
        entity_type="user",
        entity_id=str(user.id),
        metadata={"role": user.role, "is_active": user.is_active},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(user)
    biz = db.scalar(select(Business.business_name).where(Business.owner_id == user.id).limit(1))
    return UserAdminOut(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone_number=user.phone_number,
        role=user.role,
        is_active=user.is_active,
        onboarding_completed=user.onboarding_completed,
        created_at=user.created_at,
        business_name=biz,
    )


@router.get("/sync/status", response_model=SyncStatusOut)
def get_sync_status(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> SyncStatusOut:
    return SyncStatusOut(**get_sync_status_summary(db))


@router.get("/sync/queue", response_model=PaginatedResponse[InvoiceOut])
def get_sync_queue(
    status_filter: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> PaginatedResponse[InvoiceOut]:
    query = select(Invoice).join(Buyer, Invoice.buyer_id == Buyer.id)
    count_query = select(func.count(Invoice.id)).join(Buyer, Invoice.buyer_id == Buyer.id)

    if status_filter:
        query = query.where(Invoice.status == status_filter)
        count_query = count_query.where(Invoice.status == status_filter)
    else:
        query = query.where(Invoice.status.in_(["PENDING_SYNC", "SYNCING", "REJECTED", "SYNCED_SIMULATED"]))
        count_query = count_query.where(
            Invoice.status.in_(["PENDING_SYNC", "SYNCING", "REJECTED", "SYNCED_SIMULATED"])
        )

    if search:
        term = f"%{search.strip()}%"
        cond = or_(
            Invoice.provisional_reference.ilike(term),
            Buyer.buyer_name.ilike(term),
            Buyer.tpin.ilike(term),
        )
        query = query.where(cond)
        count_query = count_query.where(cond)

    total = db.scalar(count_query) or 0
    rows = (
        db.scalars(
            query.options(
                joinedload(Invoice.items),
                joinedload(Invoice.buyer),
                joinedload(Invoice.business),
            )
            .order_by(Invoice.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .all()
    )

    items = [
        InvoiceOut(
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
            items_count=len(inv.items),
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
        for inv in rows
    ]

    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=max(1, math.ceil(total / page_size)),
    )


@router.post("/sync/process", response_model=SyncProcessResult)
def trigger_sync_process(
    payload: SyncProcessRequest,
    request: Request,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> SyncProcessResult:
    result = process_pending_invoices(
        db,
        invoice_id=payload.invoice_id,
        force_retry=payload.force_retry,
        actor_id=current_user.id,
        ip_address=get_client_ip(request),
    )
    return SyncProcessResult(**result)


@router.post("/sync/invoices/{invoice_id}/retry", response_model=SyncProcessResult)
def retry_single_invoice_sync(
    invoice_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> SyncProcessResult:
    inv = db.get(Invoice, invoice_id)
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found.")
    if inv.status == "SYNCED_SIMULATED":
        raise HTTPException(status_code=400, detail="Invoice has already been synchronised (simulated).")
    if inv.status == "REJECTED":
        # Allow admin manual retry of a rejected invoice by placing it back into PENDING_SYNC
        inv.status = "PENDING_SYNC"
        inv.next_retry_at = None
        db.commit()

    result = process_pending_invoices(
        db,
        invoice_id=invoice_id,
        force_retry=True,
        actor_id=current_user.id,
        ip_address=get_client_ip(request),
    )
    return SyncProcessResult(**result)


@router.patch("/sync/service-status", response_model=SyncStatusOut)
def update_sync_service_status(
    payload: SyncServiceToggleRequest,
    request: Request,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> SyncStatusOut:
    set_simulator_config(
        db,
        available=payload.available,
        simulation_mode=payload.simulation_mode,
        user_id=current_user.id,
        ip_address=get_client_ip(request),
    )
    return SyncStatusOut(**get_sync_status_summary(db))


@router.post("/demo-scenario", response_model=SyncStatusOut)
def set_demo_scenario(
    payload: DemoModeScenarioRequest,
    request: Request,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> SyncStatusOut:
    mapping = {
        "NORMAL": (True, "NORMAL"),
        "OUTAGE": (False, "NORMAL"),
        "REJECTION": (True, "FORCE_REJECT"),
        "TEMP_FAILURE": (True, "FORCE_TEMP_FAILURE"),
    }
    available, mode = mapping[payload.scenario]
    set_simulator_config(
        db,
        available=available,
        simulation_mode=mode,
        user_id=current_user.id,
        ip_address=get_client_ip(request),
    )
    return SyncStatusOut(**get_sync_status_summary(db))


@router.get("/audit-logs", response_model=PaginatedResponse[AuditLogOut])
def list_audit_logs(
    action: str | None = Query(default=None),
    entity_type: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> PaginatedResponse[AuditLogOut]:
    query = select(AuditLog)
    count_query = select(func.count(AuditLog.id))
    if action:
        query = query.where(AuditLog.action.ilike(f"%{action.strip()}%"))
        count_query = count_query.where(AuditLog.action.ilike(f"%{action.strip()}%"))
    if entity_type:
        query = query.where(AuditLog.entity_type == entity_type)
        count_query = count_query.where(AuditLog.entity_type == entity_type)

    total = db.scalar(count_query) or 0
    rows = db.scalars(
        query.order_by(AuditLog.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    items: list[AuditLogOut] = []
    for log in rows:
        actor = db.get(User, log.user_id) if log.user_id else None
        items.append(
            AuditLogOut(
                id=log.id,
                user_id=log.user_id,
                actor_name=actor.full_name if actor else "System / USSD",
                actor_email=actor.email if actor else None,
                business_id=log.business_id,
                action=log.action,
                entity_type=log.entity_type,
                entity_id=log.entity_id,
                metadata_json=log.metadata_json,
                ip_address=log.ip_address,
                created_at=log.created_at,
            )
        )

    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=max(1, math.ceil(total / page_size)),
    )


@router.get("/system-health", response_model=SystemHealthOut)
def get_system_health(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> SystemHealthOut:
    settings = get_settings()
    db_status = "HEALTHY"
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_status = "ERROR"

    available, mode, last_sync_at = get_simulator_config(db)
    pending_depth = db.scalar(
        select(func.count(Invoice.id)).where(Invoice.status == "PENDING_SYNC")
    ) or 0

    return SystemHealthOut(
        api_status="HEALTHY",
        database_status=db_status,
        ussd_simulator_status="ACTIVE_SIMULATED",
        sms_simulator_status="ACTIVE_SIMULATED",
        zra_simulator_status="AVAILABLE_SIMULATED" if available else "UNAVAILABLE_SIMULATED",
        zra_simulator_available=available,
        simulation_mode=mode,
        background_worker_enabled=settings.ENABLE_BACKGROUND_WORKER,
        last_sync_at=last_sync_at,
        pending_queue_depth=pending_depth,
        disclaimer="All telecom (USSD/SMS) and ZRA integrations in this prototype are local simulators.",
    )


@router.get("/tax-configurations", response_model=list[TaxConfigOut])
def list_tax_configurations_admin(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[TaxConfigOut]:
    rows = db.scalars(select(TaxConfiguration).order_by(TaxConfiguration.code.asc())).all()
    return [TaxConfigOut.model_validate(r) for r in rows]


@router.post("/tax-configurations", response_model=TaxConfigOut, status_code=status.HTTP_201_CREATED)
def create_tax_configuration(
    payload: TaxConfigCreate,
    request: Request,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> TaxConfigOut:
    code = payload.code.strip().upper()
    if db.scalar(select(TaxConfiguration).where(TaxConfiguration.code == code)):
        raise HTTPException(status_code=400, detail="Tax configuration code already exists.")
    if payload.is_default:
        for row in db.scalars(select(TaxConfiguration).where(TaxConfiguration.is_default.is_(True))).all():
            row.is_default = False

    cfg = TaxConfiguration(
        code=code,
        label=payload.label.strip(),
        rate=payload.rate,
        is_default=payload.is_default,
        is_active=payload.is_active,
        notes=payload.notes,
    )
    db.add(cfg)
    db.flush()
    record_audit(
        db,
        user_id=current_user.id,
        action="TAX_CONFIGURATION_CREATED",
        entity_type="tax_configuration",
        entity_id=str(cfg.id),
        metadata={"code": cfg.code, "rate": str(cfg.rate)},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(cfg)
    return TaxConfigOut.model_validate(cfg)


@router.patch("/tax-configurations/{tax_id}", response_model=TaxConfigOut)
def update_tax_configuration(
    tax_id: uuid.UUID,
    payload: TaxConfigUpdate,
    request: Request,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> TaxConfigOut:
    cfg = db.get(TaxConfiguration, tax_id)
    if not cfg:
        raise HTTPException(status_code=404, detail="Tax configuration not found.")

    if payload.is_default:
        for row in db.scalars(
            select(TaxConfiguration).where(TaxConfiguration.id != cfg.id)
        ).all():
            row.is_default = False

    if payload.label is not None:
        cfg.label = payload.label.strip()
    if payload.rate is not None:
        cfg.rate = payload.rate
    if payload.is_default is not None:
        cfg.is_default = payload.is_default
    if payload.is_active is not None:
        cfg.is_active = payload.is_active
    if payload.notes is not None:
        cfg.notes = payload.notes

    record_audit(
        db,
        user_id=current_user.id,
        action="TAX_CONFIGURATION_UPDATED",
        entity_type="tax_configuration",
        entity_id=str(cfg.id),
        metadata={"code": cfg.code, "rate": str(cfg.rate), "is_default": cfg.is_default},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(cfg)
    return TaxConfigOut.model_validate(cfg)
