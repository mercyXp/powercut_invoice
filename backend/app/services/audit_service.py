import uuid
from typing import Any

from sqlalchemy.orm import Session

from app.models.audit_settings import AuditLog


def record_audit(
    db: Session,
    *,
    action: str,
    entity_type: str,
    entity_id: str,
    user_id: uuid.UUID | None = None,
    business_id: uuid.UUID | None = None,
    metadata: dict[str, Any] | None = None,
    ip_address: str | None = None,
) -> AuditLog:
    """Append an immutable audit log record."""
    entry = AuditLog(
        user_id=user_id,
        business_id=business_id,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        metadata_json=metadata or {},
        ip_address=ip_address,
    )
    db.add(entry)
    return entry
