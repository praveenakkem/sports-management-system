from datetime import datetime, timezone
import math
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_admin
from app.database import get_db
from app.models.activity import SystemSetting
from app.models.player import Player
from app.models.team import Team, TeamJoinRequest, TeamMember
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.team import (
    TeamJoinRequestCreate,
    TeamJoinRequestDecision,
    TeamJoinRequestOut,
)
from app.services.activity_service import log_activity
from app.services.team_service import assign_player_to_team, get_active_member_count

router = APIRouter(prefix="/api/team-requests", tags=["Team Join Requests"])


def _serialize_request(req: TeamJoinRequest, db: Session) -> TeamJoinRequestOut:
    team = req.team
    player = req.player
    current_count = get_active_member_count(db, team.id)
    available_slots = max(0, team.max_capacity - current_count)
    return TeamJoinRequestOut(
        id=req.id,
        team_id=team.id,
        team_name=team.name,
        sport_id=team.sport_id,
        sport_name=team.sport.name if team.sport else "Unknown",
        team_capacity_display=f"{current_count}/{team.max_capacity} Players",
        team_available_slots=available_slots,
        player_id=player.id,
        player_name=player.full_name,
        player_email=player.email,
        player_city=player.city,
        message=req.message,
        status=req.status,
        rejection_reason=req.rejection_reason,
        reviewed_by=req.reviewed_by,
        reviewed_at=req.reviewed_at,
        created_at=req.created_at,
    )


@router.post("", response_model=TeamJoinRequestOut, status_code=status.HTTP_201_CREATED)
def create_team_request(
    payload: TeamJoinRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    player = db.query(Player).filter(Player.user_id == current_user.id).first()
    if not player:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No player profile is linked to your account.",
        )
    if player.status != "Active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only active players can request to join teams.",
        )

    team = db.query(Team).filter(Team.id == payload.team_id).first()
    if not team:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team not found.")
    if team.status != "Active":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This team is currently inactive.")

    # Check if team already full
    current_count = get_active_member_count(db, team.id)
    if current_count >= team.max_capacity:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Team '{team.name}' is already full ({current_count}/{team.max_capacity} Players).",
        )

    # Check if player already belongs to an active team for this sport
    existing_active = (
        db.query(TeamMember, Team)
        .join(Team, TeamMember.team_id == Team.id)
        .filter(
            TeamMember.player_id == player.id,
            TeamMember.sport_id == team.sport_id,
            TeamMember.is_active == True,  # noqa: E712
        )
        .first()
    )
    if existing_active:
        _, active_team = existing_active
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"You are already an active member of '{active_team.name}' for {team.sport.name}.",
        )

    # Prevent duplicate pending request
    dup_pending = (
        db.query(TeamJoinRequest)
        .filter(
            TeamJoinRequest.team_id == team.id,
            TeamJoinRequest.player_id == player.id,
            TeamJoinRequest.status == "Pending",
        )
        .first()
    )
    if dup_pending:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"You already have a pending request to join '{team.name}'.",
        )

    max_setting = (
        db.query(SystemSetting)
        .filter(SystemSetting.setting_key == "max_pending_requests_per_player")
        .first()
    )
    max_pending = int(max_setting.setting_value) if max_setting else 5
    current_pending = (
        db.query(func.count(TeamJoinRequest.id))
        .filter(TeamJoinRequest.player_id == player.id, TeamJoinRequest.status == "Pending")
        .scalar()
        or 0
    )
    if current_pending >= max_pending:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"You have reached the maximum of {max_pending} pending team requests.",
        )

    req = TeamJoinRequest(
        team_id=team.id,
        player_id=player.id,
        message=payload.message,
        status="Pending",
    )
    db.add(req)
    db.flush()

    log_activity(
        db,
        action="REQUEST",
        entity_type="TEAM_REQUEST",
        entity_id=req.id,
        user_id=current_user.id,
        description=f"{player.full_name} requested to join '{team.name}'.",
    )
    db.commit()
    db.refresh(req)
    return _serialize_request(req, db)


@router.get("", response_model=PaginatedResponse[TeamJoinRequestOut])
def list_team_requests(
    req_status: Optional[str] = Query(default=None, alias="status"),
    team_id: Optional[int] = Query(default=None),
    search: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(TeamJoinRequest).join(Team).join(Player)

    if current_user.role != "ADMIN":
        player = db.query(Player).filter(Player.user_id == current_user.id).first()
        if not player:
            return PaginatedResponse[TeamJoinRequestOut](
                items=[], total=0, page=page, page_size=page_size, total_pages=1
            )
        query = query.filter(TeamJoinRequest.player_id == player.id)

    if req_status and req_status != "All":
        query = query.filter(TeamJoinRequest.status == req_status)
    if team_id is not None:
        query = query.filter(TeamJoinRequest.team_id == team_id)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter((Player.full_name.ilike(term)) | (Team.name.ilike(term)))

    total = query.count()
    total_pages = max(1, math.ceil(total / page_size))
    items = (
        query.order_by(TeamJoinRequest.created_at.desc(), TeamJoinRequest.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return PaginatedResponse[TeamJoinRequestOut](
        items=[_serialize_request(r, db) for r in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.put("/{request_id}/approve", response_model=TeamJoinRequestOut)
def approve_team_request(
    request_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    req = db.query(TeamJoinRequest).filter(TeamJoinRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Join request not found.")
    if req.status != "Pending":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"This request has already been {req.status.lower()}.",
        )

    try:
        assign_player_to_team(db, team_id=req.team_id, player_id=req.player_id, role_in_team="Player")
        req.status = "Approved"
        req.reviewed_by = admin.id
        req.reviewed_at = datetime.now(timezone.utc)

        log_activity(
            db,
            action="APPROVE",
            entity_type="TEAM_REQUEST",
            entity_id=req.id,
            user_id=admin.id,
            description=f"Approved {req.player.full_name} to join '{req.team.name}'.",
        )
        db.commit()
        db.refresh(req)
        return _serialize_request(req, db)
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to approve request: {exc}") from exc


@router.put("/{request_id}/reject", response_model=TeamJoinRequestOut)
def reject_team_request(
    request_id: int,
    payload: Optional[TeamJoinRequestDecision] = None,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    req = db.query(TeamJoinRequest).filter(TeamJoinRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Join request not found.")
    if req.status != "Pending":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"This request has already been {req.status.lower()}.",
        )

    req.status = "Rejected"
    req.reviewed_by = admin.id
    req.reviewed_at = datetime.now(timezone.utc)
    if payload and payload.rejection_reason:
        req.rejection_reason = payload.rejection_reason.strip()

    log_activity(
        db,
        action="REJECT",
        entity_type="TEAM_REQUEST",
        entity_id=req.id,
        user_id=admin.id,
        description=f"Rejected {req.player.full_name}'s request to join '{req.team.name}'.",
    )
    db.commit()
    db.refresh(req)
    return _serialize_request(req, db)
