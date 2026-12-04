import uuid

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_client_ip, get_current_user
from app.core.rate_limit import rate_limit_auth
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.db.session import get_db
from app.models.business import Business, BusinessMember
from app.models.user import User
from app.schemas.auth import (
    BusinessSummary,
    LoginRequest,
    OnboardingUpdateRequest,
    PasswordChangeRequest,
    RefreshRequest,
    RegisterRequest,
    TokenResponse,
    UserOut,
    UserProfileUpdate,
)
from app.schemas.common import MessageResponse
from app.services.audit_service import record_audit
from app.services.ussd_service import normalize_phone

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _build_user_out(db: Session, user: User) -> UserOut:
    biz = db.scalar(select(Business).where(Business.owner_id == user.id).limit(1))
    if not biz:
        membership = db.scalar(
            select(BusinessMember).where(BusinessMember.user_id == user.id).limit(1)
        )
        if membership:
            biz = db.get(Business, membership.business_id)
    return UserOut(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone_number=user.phone_number,
        role=user.role,
        is_active=user.is_active,
        onboarding_completed=user.onboarding_completed,
        created_at=user.created_at,
        business=BusinessSummary.model_validate(biz) if biz else None,
    )


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit_auth)],
)
def register(
    payload: RegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenResponse:
    email = payload.email.lower().strip()
    phone = normalize_phone(payload.phone_number)

    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=400, detail="An account with this email already exists.")
    if db.scalar(select(User).where(User.phone_number == phone)):
        raise HTTPException(
            status_code=400, detail="An account with this phone number already exists."
        )
    if db.scalar(select(Business).where(Business.phone_number == phone)):
        raise HTTPException(
            status_code=400, detail="A business with this phone number is already registered."
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        phone_number=phone,
        password_hash=hash_password(payload.password),
        role="BUSINESS_OWNER",
        is_active=True,
        onboarding_completed=False,
    )
    db.add(user)
    db.flush()

    business = Business(
        owner_id=user.id,
        business_name=payload.business_name.strip(),
        business_type=payload.business_type.strip(),
        address=payload.address.strip(),
        phone_number=phone,
        email=email,
        tpin=payload.tpin.strip().upper(),
        verification_status="UNVERIFIED_PROTOTYPE",
        is_active=True,
    )
    db.add(business)
    db.flush()

    db.add(
        BusinessMember(
            business_id=business.id,
            user_id=user.id,
            assigned_role="OWNER",
        )
    )

    ip = get_client_ip(request)
    record_audit(
        db,
        user_id=user.id,
        business_id=business.id,
        action="BUSINESS_REGISTERED",
        entity_type="business",
        entity_id=str(business.id),
        metadata={"business_name": business.business_name, "email": email},
        ip_address=ip,
    )
    db.commit()
    db.refresh(user)

    return TokenResponse(
        access_token=create_access_token(str(user.id), user.role),
        refresh_token=create_refresh_token(str(user.id), user.role),
        user=_build_user_out(db, user),
    )


@router.post("/login", response_model=TokenResponse, dependencies=[Depends(rate_limit_auth)])
def login(
    payload: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenResponse:
    email = payload.email.lower().strip()
    user = db.scalar(select(User).where(User.email == email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email address or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated by an administrator.",
        )

    record_audit(
        db,
        user_id=user.id,
        action="USER_LOGIN",
        entity_type="user",
        entity_id=str(user.id),
        metadata={"role": user.role},
        ip_address=get_client_ip(request),
    )
    db.commit()

    return TokenResponse(
        access_token=create_access_token(str(user.id), user.role),
        refresh_token=create_refresh_token(str(user.id), user.role),
        user=_build_user_out(db, user),
    )


@router.post("/refresh", response_model=TokenResponse, dependencies=[Depends(rate_limit_auth)])
def refresh_tokens(payload: RefreshRequest, db: Session = Depends(get_db)) -> TokenResponse:
    try:
        claims = decode_token(payload.refresh_token)
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token.")
    if claims.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Invalid refresh token.")

    try:
        user_id = uuid.UUID(str(claims.get("sub")))
    except ValueError:
        raise HTTPException(status_code=401, detail="Invalid refresh token.")

    user = db.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User account unavailable.")

    return TokenResponse(
        access_token=create_access_token(str(user.id), user.role),
        refresh_token=create_refresh_token(str(user.id), user.role),
        user=_build_user_out(db, user),
    )


@router.get("/me", response_model=UserOut)
def get_me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    return _build_user_out(db, current_user)


@router.patch("/me", response_model=UserOut)
def update_profile(
    payload: UserProfileUpdate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.phone_number is not None:
        normalized = normalize_phone(payload.phone_number)
        existing = db.scalar(
            select(User).where(User.phone_number == normalized, User.id != current_user.id)
        )
        if existing:
            raise HTTPException(status_code=400, detail="Phone number already in use.")
        current_user.phone_number = normalized

    record_audit(
        db,
        user_id=current_user.id,
        action="USER_PROFILE_UPDATED",
        entity_type="user",
        entity_id=str(current_user.id),
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(current_user)
    return _build_user_out(db, current_user)


@router.post("/change-password", response_model=MessageResponse)
def change_password(
    payload: PasswordChangeRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    current_user.password_hash = hash_password(payload.new_password)
    record_audit(
        db,
        user_id=current_user.id,
        action="USER_PASSWORD_CHANGED",
        entity_type="user",
        entity_id=str(current_user.id),
        ip_address=get_client_ip(request),
    )
    db.commit()
    return MessageResponse(message="Password updated successfully.")


@router.post("/onboarding", response_model=UserOut)
def complete_onboarding(
    payload: OnboardingUpdateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    current_user.full_name = payload.full_name.strip()
    current_user.phone_number = normalize_phone(payload.phone_number)
    current_user.onboarding_completed = True

    biz = db.scalar(select(Business).where(Business.owner_id == current_user.id).limit(1))
    biz_phone = normalize_phone(payload.business_phone)
    if biz:
        conflict = db.scalar(
            select(Business).where(Business.phone_number == biz_phone, Business.id != biz.id)
        )
        if conflict:
            raise HTTPException(
                status_code=400, detail="Another business already uses this phone number."
            )
        biz.business_name = payload.business_name.strip()
        biz.business_type = payload.business_type.strip()
        biz.tpin = payload.tpin.strip().upper()
        biz.address = payload.address.strip()
        biz.phone_number = biz_phone
        biz.email = payload.business_email
    else:
        biz = Business(
            owner_id=current_user.id,
            business_name=payload.business_name.strip(),
            business_type=payload.business_type.strip(),
            tpin=payload.tpin.strip().upper(),
            address=payload.address.strip(),
            phone_number=biz_phone,
            email=payload.business_email,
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
        action="ONBOARDING_COMPLETED",
        entity_type="business",
        entity_id=str(biz.id),
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(current_user)
    return _build_user_out(db, current_user)


@router.post("/logout", response_model=MessageResponse)
def logout(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    record_audit(
        db,
        user_id=current_user.id,
        action="USER_LOGOUT",
        entity_type="user",
        entity_id=str(current_user.id),
        ip_address=get_client_ip(request),
    )
    db.commit()
    return MessageResponse(message="Logged out successfully.")
