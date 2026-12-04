import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_client_ip, get_optional_user
from app.core.rate_limit import rate_limit_sensitive
from app.db.session import get_db
from app.models.user import User
from app.models.ussd import UssdSession
from app.schemas.ussd import UssdInputRequest, UssdSessionOut, UssdStartRequest
from app.services.ussd_service import cancel_ussd_session, handle_ussd_input, start_ussd_session

router = APIRouter(prefix="/ussd", tags=["USSD Simulator"])


def _to_session_out(sess: UssdSession) -> UssdSessionOut:
    data = dict(sess.session_data or {})
    return UssdSessionOut(
        id=sess.id,
        session_reference=sess.session_reference,
        phone_number=sess.phone_number,
        business_id=sess.business_id,
        current_state=sess.current_state,
        status=sess.status,
        screen_text=data.get("screen_text", ""),
        expect_input=bool(data.get("expect_input", True)),
        is_terminal=bool(data.get("is_terminal", False)),
        provisional_reference=data.get("provisional_reference"),
        created_invoice_id=uuid.UUID(data["created_invoice_id"])
        if data.get("created_invoice_id")
        else None,
        session_data=data,
        expires_at=sess.expires_at,
        updated_at=sess.updated_at,
    )


@router.post(
    "/sessions",
    response_model=UssdSessionOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit_sensitive)],
)
def create_ussd_session(
    payload: UssdStartRequest,
    request: Request,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> UssdSessionOut:
    sess, _ = start_ussd_session(
        db,
        phone_number=payload.phone_number,
        user_id=current_user.id if current_user else None,
        ip_address=get_client_ip(request),
    )
    return _to_session_out(sess)


@router.post(
    "/sessions/{session_id}/input",
    response_model=UssdSessionOut,
    dependencies=[Depends(rate_limit_sensitive)],
)
def submit_ussd_input(
    session_id: uuid.UUID,
    payload: UssdInputRequest,
    request: Request,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> UssdSessionOut:
    sess = handle_ussd_input(
        db,
        session_id=session_id,
        raw_input=payload.input,
        user_id=current_user.id if current_user else None,
        ip_address=get_client_ip(request),
    )
    return _to_session_out(sess)


@router.get("/sessions/{session_id}", response_model=UssdSessionOut)
def get_ussd_session(
    session_id: uuid.UUID,
    db: Session = Depends(get_db),
) -> UssdSessionOut:
    sess = db.get(UssdSession, session_id)
    if not sess:
        raise HTTPException(status_code=404, detail="USSD session not found.")
    return _to_session_out(sess)


@router.post("/sessions/{session_id}/cancel", response_model=UssdSessionOut)
def cancel_session(
    session_id: uuid.UUID,
    db: Session = Depends(get_db),
) -> UssdSessionOut:
    sess = cancel_ussd_session(db, session_id=session_id)
    return _to_session_out(sess)
