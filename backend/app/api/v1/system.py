from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_business_user
from app.db.session import get_db
from app.models.audit_settings import TaxConfiguration
from app.models.user import User
from app.schemas.admin import TaxConfigOut
from app.services.sync_service import get_simulator_config

router = APIRouter(prefix="/system", tags=["System Status"])


@router.get("/status")
def get_public_service_status(
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> dict:
    available, mode, last_sync_at = get_simulator_config(db)
    return {
        "powercut_service": "ONLINE",
        "zra_simulator_status": "AVAILABLE_SIMULATED" if available else "UNAVAILABLE_SIMULATED",
        "zra_simulator_available": available,
        "simulation_mode": mode,
        "ussd_simulator_status": "ACTIVE_SIMULATED",
        "sms_simulator_status": "ACTIVE_SIMULATED",
        "last_sync_at": last_sync_at,
        "disclaimer": "Prototype simulators active. Not connected to live ZRA or telecom gateways.",
    }


@router.get("/tax-rates", response_model=list[TaxConfigOut])
def list_active_tax_rates(
    current_user: User = Depends(require_business_user),
    db: Session = Depends(get_db),
) -> list[TaxConfigOut]:
    rows = db.scalars(
        select(TaxConfiguration)
        .where(TaxConfiguration.is_active.is_(True))
        .order_by(TaxConfiguration.is_default.desc(), TaxConfiguration.code.asc())
    ).all()
    return [TaxConfigOut.model_validate(r) for r in rows]
