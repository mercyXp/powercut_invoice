import asyncio
import logging
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.db.session import SessionLocal
from app.models.audit_settings import SystemSetting
from app.models.invoice import Invoice
from app.models.sync_sms import SyncAttempt
from app.providers.zra_provider import SimulatedZraSyncProvider, ZraSyncProvider
from app.services.audit_service import record_audit
from app.services.sms_service import notify_invoice_sync_result

logger = logging.getLogger(__name__)

SETTING_ZRA_AVAILABLE = "zra_simulator_available"
SETTING_ZRA_MODE = "zra_simulation_mode"
SETTING_LAST_SYNC_AT = "last_sync_at"
MAX_AUTO_ATTEMPTS = 5


def get_zra_provider() -> ZraSyncProvider:
    return SimulatedZraSyncProvider()


def _get_setting(db: Session, key: str, default_value: dict) -> dict:
    row = db.scalar(select(SystemSetting).where(SystemSetting.setting_key == key))
    if row:
        return row.setting_value
    return default_value


def _set_setting(
    db: Session,
    key: str,
    value: dict,
    description: str,
    user_id: uuid.UUID | None = None,
) -> SystemSetting:
    row = db.scalar(select(SystemSetting).where(SystemSetting.setting_key == key))
    if row:
        row.setting_value = value
        row.updated_by = user_id
        row.updated_at = datetime.now(timezone.utc)
    else:
        row = SystemSetting(
            setting_key=key,
            setting_value=value,
            description=description,
            updated_by=user_id,
        )
        db.add(row)
    db.flush()
    return row


def get_simulator_config(db: Session) -> tuple[bool, str, datetime | None]:
    settings = get_settings()
    avail_data = _get_setting(
        db, SETTING_ZRA_AVAILABLE, {"available": settings.ZRA_SIMULATOR_AVAILABLE}
    )
    mode_data = _get_setting(db, SETTING_ZRA_MODE, {"mode": "NORMAL"})
    last_sync_data = _get_setting(db, SETTING_LAST_SYNC_AT, {"timestamp": None})

    available = bool(avail_data.get("available", False))
    mode = str(mode_data.get("mode", "NORMAL"))
    last_sync_raw = last_sync_data.get("timestamp")
    last_sync_at = datetime.fromisoformat(last_sync_raw) if last_sync_raw else None
    return available, mode, last_sync_at


def set_simulator_config(
    db: Session,
    *,
    available: bool,
    simulation_mode: str | None = None,
    user_id: uuid.UUID | None = None,
    ip_address: str | None = None,
) -> tuple[bool, str]:
    _set_setting(
        db,
        SETTING_ZRA_AVAILABLE,
        {"available": available},
        "Simulated ZRA synchronisation service availability toggle",
        user_id=user_id,
    )
    current_avail, current_mode, _ = get_simulator_config(db)
    new_mode = simulation_mode or current_mode
    if simulation_mode is not None:
        _set_setting(
            db,
            SETTING_ZRA_MODE,
            {"mode": new_mode},
            "Simulated ZRA response mode (NORMAL, FORCE_ACCEPT, FORCE_REJECT, FORCE_TEMP_FAILURE)",
            user_id=user_id,
        )

    record_audit(
        db,
        user_id=user_id,
        action="ZRA_SIMULATOR_CONFIG_UPDATED",
        entity_type="system_setting",
        entity_id=SETTING_ZRA_AVAILABLE,
        metadata={"available": available, "simulation_mode": new_mode},
        ip_address=ip_address,
    )
    db.commit()
    return available, new_mode


def _build_sync_payload(invoice: Invoice) -> dict:
    return {
        "provisional_reference": invoice.provisional_reference,
        "idempotency_key": invoice.idempotency_key or str(invoice.id),
        "channel": invoice.channel,
        "currency": invoice.currency,
        "subtotal": str(invoice.subtotal),
        "tax_amount": str(invoice.tax_amount),
        "total_amount": str(invoice.total_amount),
        "notes": invoice.notes,
        "seller": {
            "business_name": invoice.business.business_name,
            "tpin": invoice.business.tpin,
        },
        "buyer": {
            "buyer_name": invoice.buyer.buyer_name,
            "tpin": invoice.buyer.tpin,
        },
        "items": [
            {
                "description": item.description,
                "quantity": str(item.quantity),
                "unit_price": str(item.unit_price),
                "tax_rate": str(item.tax_rate),
                "tax_amount": str(item.tax_amount),
                "line_total": str(item.line_total),
            }
            for item in invoice.items
        ],
    }


def process_pending_invoices(
    db: Session,
    *,
    invoice_id: uuid.UUID | None = None,
    force_retry: bool = False,
    actor_id: uuid.UUID | None = None,
    ip_address: str | None = None,
    limit: int = 25,
) -> dict:
    """
    Process pending invoices safely using PostgreSQL row-level locking
    (FOR UPDATE SKIP LOCKED) to prevent concurrent worker double-processing.
    """
    available, mode, _ = get_simulator_config(db)
    now = datetime.now(timezone.utc)

    if not available and not invoice_id:
        return {
            "processed_count": 0,
            "accepted_count": 0,
            "rejected_count": 0,
            "temp_failure_count": 0,
            "skipped_unavailable": True,
            "results": [],
        }

    query = select(Invoice).where(Invoice.status == "PENDING_SYNC")
    if invoice_id:
        query = select(Invoice).where(
            Invoice.id == invoice_id,
            Invoice.status.in_(["PENDING_SYNC"]),
        )
    elif not force_retry:
        query = query.where(
            Invoice.sync_attempts_count < MAX_AUTO_ATTEMPTS,
            or_(Invoice.next_retry_at.is_(None), Invoice.next_retry_at <= now),
        )

    # Lock selected rows and skip rows locked by another worker
    locked_query = query.order_by(Invoice.created_at.asc()).limit(limit).with_for_update(skip_locked=True)
    locked_invoices = db.scalars(locked_query).all()

    if not locked_invoices:
        return {
            "processed_count": 0,
            "accepted_count": 0,
            "rejected_count": 0,
            "temp_failure_count": 0,
            "skipped_unavailable": not available,
            "results": [],
        }

    provider = get_zra_provider()
    accepted_count = 0
    rejected_count = 0
    temp_failure_count = 0
    results: list[dict] = []

    for inv_stub in locked_invoices:
        inv = db.scalar(
            select(Invoice)
            .options(joinedload(Invoice.items), joinedload(Invoice.buyer), joinedload(Invoice.business))
            .where(Invoice.id == inv_stub.id)
        )
        if not inv:
            continue

        # Mark transient SYNCING state while processing inside transaction
        inv.status = "SYNCING"
        inv.sync_attempts_count += 1
        attempt_no = inv.sync_attempts_count
        req_payload = _build_sync_payload(inv)

        sync_res = provider.submit_invoice(
            req_payload,
            service_available=available,
            simulation_mode=mode,
        )

        attempt = SyncAttempt(
            invoice_id=inv.id,
            attempt_number=attempt_no,
            provider=sync_res.provider,
            request_payload=req_payload,
            response_payload=sync_res.response_payload,
            response_status=sync_res.status,
            error_code=sync_res.error_code,
            error_message=sync_res.error_message,
            attempted_at=now,
        )
        db.add(attempt)

        inv.last_sync_at = now

        if sync_res.status == "ACCEPTED_SIMULATED":
            inv.status = "SYNCED_SIMULATED"
            inv.zra_reference = sync_res.acknowledgement_ref
            inv.rejection_code = None
            inv.rejection_reason = None
            inv.next_retry_at = None
            accepted_count += 1
            notify_invoice_sync_result(
                db, invoice=inv, business=inv.business, outcome="ACCEPTED_SIMULATED"
            )
        elif sync_res.status == "REJECTED_SIMULATED":
            inv.status = "REJECTED"
            inv.rejection_code = sync_res.error_code
            inv.rejection_reason = sync_res.error_message
            inv.next_retry_at = None
            rejected_count += 1
            notify_invoice_sync_result(
                db,
                invoice=inv,
                business=inv.business,
                outcome="REJECTED_SIMULATED",
                reason=sync_res.error_message,
            )
        else:
            # UNAVAILABLE or TEMP_FAILURE: keep in PENDING_SYNC with exponential backoff
            inv.status = "PENDING_SYNC"
            backoff_seconds = min(3600, 15 * (2 ** max(0, attempt_no - 1)))
            inv.next_retry_at = now + timedelta(seconds=backoff_seconds)
            temp_failure_count += 1
            notify_invoice_sync_result(
                db,
                invoice=inv,
                business=inv.business,
                outcome=sync_res.status,
                reason=sync_res.error_message,
            )

        record_audit(
            db,
            user_id=actor_id,
            business_id=inv.business_id,
            action="INVOICE_SYNC_ATTEMPT",
            entity_type="invoice",
            entity_id=str(inv.id),
            metadata={
                "provisional_reference": inv.provisional_reference,
                "attempt_number": attempt_no,
                "response_status": sync_res.status,
                "new_invoice_status": inv.status,
                "zra_reference": inv.zra_reference,
            },
            ip_address=ip_address,
        )

        results.append(
            {
                "invoice_id": str(inv.id),
                "provisional_reference": inv.provisional_reference,
                "response_status": sync_res.status,
                "new_status": inv.status,
                "zra_reference": inv.zra_reference,
                "error_message": sync_res.error_message,
            }
        )

    _set_setting(
        db,
        SETTING_LAST_SYNC_AT,
        {"timestamp": now.isoformat()},
        "Timestamp of last simulated ZRA synchronisation worker run",
        user_id=actor_id,
    )
    db.commit()

    return {
        "processed_count": len(results),
        "accepted_count": accepted_count,
        "rejected_count": rejected_count,
        "temp_failure_count": temp_failure_count,
        "skipped_unavailable": not available,
        "results": results,
    }


def get_sync_status_summary(db: Session) -> dict:
    available, mode, last_sync_at = get_simulator_config(db)
    pending_count = db.scalar(
        select(func.count(Invoice.id)).where(Invoice.status == "PENDING_SYNC")
    ) or 0
    synced_count = db.scalar(
        select(func.count(Invoice.id)).where(Invoice.status == "SYNCED_SIMULATED")
    ) or 0
    rejected_count = db.scalar(
        select(func.count(Invoice.id)).where(Invoice.status == "REJECTED")
    ) or 0
    failed_attempts_count = db.scalar(
        select(func.count(SyncAttempt.id)).where(
            SyncAttempt.response_status.in_(["TEMP_FAILURE", "UNAVAILABLE", "REJECTED_SIMULATED"])
        )
    ) or 0

    return {
        "zra_simulator_available": available,
        "simulation_mode": mode,
        "provider": "simulated_zra",
        "pending_count": pending_count,
        "synced_count": synced_count,
        "rejected_count": rejected_count,
        "failed_attempts_count": failed_attempts_count,
        "last_sync_at": last_sync_at,
        "is_simulated": True,
        "notice": "Demonstration ZRA simulator only. Does not connect to official ZRA Smart Invoice systems.",
    }


class BackgroundSyncWorker:
    """Async background task that periodically drains the pending queue when ZRA simulator is available."""

    def __init__(self) -> None:
        self._task: asyncio.Task | None = None
        self._stop_event = asyncio.Event()

    async def start(self) -> None:
        if self._task is not None:
            return
        self._stop_event.clear()
        self._task = asyncio.create_task(self._run_loop())

    async def stop(self) -> None:
        self._stop_event.set()
        if self._task is not None:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None

    async def _run_loop(self) -> None:
        settings = get_settings()
        interval = max(5, settings.SYNC_WORKER_INTERVAL_SECONDS)
        while not self._stop_event.is_set():
            try:
                await asyncio.to_thread(self._tick)
            except Exception:
                logger.exception("Error inside background ZRA sync worker tick")
            try:
                await asyncio.wait_for(self._stop_event.wait(), timeout=interval)
            except asyncio.TimeoutError:
                continue

    @staticmethod
    def _tick() -> None:
        with SessionLocal() as db:
            available, _, _ = get_simulator_config(db)
            if available:
                process_pending_invoices(db)


sync_worker = BackgroundSyncWorker()
