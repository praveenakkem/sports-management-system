from datetime import date
from urllib.parse import quote
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.database import get_db
from app.models.activity import SystemSetting
from app.models.player import Player
from app.models.sport import Sport
from app.models.user import User
from app.schemas.auth import (
    ChangePasswordRequest,
    TokenResponse,
    UserLogin,
    UserOut,
    UserRegister,
)
from app.schemas.common import MessageResponse
from app.services.activity_service import log_activity

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _build_user_out(user: User, db: Session) -> UserOut:
    player = db.query(Player).filter(Player.user_id == user.id).first()
    return UserOut(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        role=user.role,
        is_active=user.is_active,
        created_at=user.created_at,
        player_id=player.id if player else None,
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    reg_setting = (
        db.query(SystemSetting)
        .filter(SystemSetting.setting_key == "allow_player_registration")
        .first()
    )
    if reg_setting and reg_setting.setting_value.lower() == "false":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Self-registration is currently disabled by administrator.",
        )

    existing_user = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    existing_player = db.query(Player).filter(Player.email == payload.email.lower()).first()
    if existing_player and existing_player.user_id is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A player account with this email already exists.",
        )

    if payload.preferred_sport_id is not None:
        sport = db.query(Sport).filter(Sport.id == payload.preferred_sport_id).first()
        if not sport:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Selected preferred sport does not exist.",
            )

    try:
        user = User(
            full_name=payload.full_name.strip(),
            email=payload.email.lower(),
            password_hash=hash_password(payload.password),
            role="PLAYER",
            is_active=True,
        )
        db.add(user)
        db.flush()

        if existing_player:
            existing_player.user_id = user.id
            existing_player.full_name = payload.full_name.strip()
        else:
            avatar_url = f"https://api.dicebear.com/9.x/initials/svg?seed={quote(payload.full_name.strip())}"
            player = Player(
                user_id=user.id,
                full_name=payload.full_name.strip(),
                email=payload.email.lower(),
                phone_number=payload.phone_number or "+91-9000000000",
                age=payload.age or 20,
                gender=payload.gender or "Male",
                city=(payload.city or "Mumbai").strip(),
                preferred_sport_id=payload.preferred_sport_id,
                profile_image=avatar_url,
                registration_date=date.today(),
                status="Active",
            )
            db.add(player)

        log_activity(
            db,
            action="REGISTER",
            entity_type="USER",
            entity_id=user.id,
            user_id=user.id,
            description=f"New player registered: {user.full_name} ({user.email}).",
        )
        db.commit()
        db.refresh(user)
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Registration failed: {exc}",
        ) from exc

    token = create_access_token(subject=user.id, role=user.role)
    return TokenResponse(access_token=token, user=_build_user_out(user, db))


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated. Contact an administrator.",
        )

    token = create_access_token(subject=user.id, role=user.role)
    return TokenResponse(access_token=token, user=_build_user_out(user, db))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _build_user_out(current_user, db)


@router.post("/logout", response_model=MessageResponse)
def logout(current_user: User = Depends(get_current_user)):
    return MessageResponse(message="Logged out successfully.")


@router.post("/change-password", response_model=MessageResponse)
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    current_user.password_hash = hash_password(payload.new_password)
    log_activity(
        db,
        action="UPDATE",
        entity_type="USER",
        entity_id=current_user.id,
        user_id=current_user.id,
        description=f"Password updated for {current_user.email}.",
    )
    db.commit()
    return MessageResponse(message="Password changed successfully.")
