from datetime import date
import math
from typing import Optional
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_admin
from app.core.security import hash_password
from app.database import get_db
from app.models.match import Match
from app.models.player import Player
from app.models.sport import Sport
from app.models.team import Team, TeamMember
from app.models.tournament import Tournament
from app.models.user import User
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.player import (
    PlayerCreate,
    PlayerDetailOut,
    PlayerMatchHistoryItem,
    PlayerOut,
    PlayerParticipationItem,
    PlayerUpdate,
)
from app.services.activity_service import log_activity

router = APIRouter(prefix="/api/players", tags=["Players"])


def _serialize_player(player: Player, db: Session) -> PlayerOut:
    sport_name = player.preferred_sport.name if player.preferred_sport else None
    active_memberships = (
        db.query(TeamMember)
        .filter(TeamMember.player_id == player.id, TeamMember.is_active == True)  # noqa: E712
        .all()
    )
    team_ids = [m.team_id for m in active_memberships]
    matches_played = 0
    if team_ids:
        matches_played = (
            db.query(func.count(Match.id))
            .filter(
                Match.status == "Completed",
                or_(Match.team_a_id.in_(team_ids), Match.team_b_id.in_(team_ids)),
            )
            .scalar()
            or 0
        )

    return PlayerOut(
        id=player.id,
        user_id=player.user_id,
        full_name=player.full_name,
        email=player.email,
        phone_number=player.phone_number,
        age=player.age,
        gender=player.gender,
        city=player.city,
        preferred_sport_id=player.preferred_sport_id,
        preferred_sport_name=sport_name,
        profile_image=player.profile_image,
        registration_date=player.registration_date,
        status=player.status,
        active_teams_count=len(active_memberships),
        matches_played=matches_played,
        created_at=player.created_at,
        updated_at=player.updated_at,
    )


@router.get("", response_model=PaginatedResponse[PlayerOut])
def list_players(
    search: Optional[str] = Query(default=None),
    sport_id: Optional[int] = Query(default=None),
    player_status: Optional[str] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = db.query(Player)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            (Player.full_name.ilike(term)) | (Player.email.ilike(term)) | (Player.city.ilike(term))
        )
    if sport_id is not None:
        query = query.filter(Player.preferred_sport_id == sport_id)
    if player_status and player_status != "All":
        query = query.filter(Player.status == player_status)

    total = query.count()
    total_pages = max(1, math.ceil(total / page_size))
    players = (
        query.order_by(Player.created_at.desc(), Player.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return PaginatedResponse[PlayerOut](
        items=[_serialize_player(p, db) for p in players],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/{player_id}", response_model=PlayerDetailOut)
def get_player(player_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    player = db.query(Player).filter(Player.id == player_id).first()
    if not player:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Player not found.")

    base = _serialize_player(player, db)
    memberships = (
        db.query(TeamMember, Team, Sport)
        .join(Team, TeamMember.team_id == Team.id)
        .join(Sport, TeamMember.sport_id == Sport.id)
        .filter(TeamMember.player_id == player_id)
        .order_by(TeamMember.is_active.desc(), TeamMember.joined_at.desc())
        .all()
    )
    teams = [
        PlayerParticipationItem(
            team_id=team.id,
            team_name=team.name,
            sport_name=sport.name,
            role_in_team=tm.role_in_team,
            is_active=tm.is_active,
            joined_at=tm.joined_at,
        )
        for tm, team, sport in memberships
    ]

    team_ids = [tm.team_id for tm, _, _ in memberships]
    recent_matches = []
    if team_ids:
        matches = (
            db.query(Match)
            .filter(or_(Match.team_a_id.in_(team_ids), Match.team_b_id.in_(team_ids)))
            .order_by(Match.match_date.desc(), Match.match_time.desc())
            .limit(15)
            .all()
        )
        for m in matches:
            recent_matches.append(
                PlayerMatchHistoryItem(
                    match_id=m.id,
                    tournament_name=m.tournament.name if m.tournament else "Friendly Match",
                    sport_name=m.sport.name,
                    team_a_name=m.team_a.name,
                    team_b_name=m.team_b.name,
                    team_a_score=m.team_a_score,
                    team_b_score=m.team_b_score,
                    winner_name=m.winner_team.name if m.winner_team else ("Draw" if m.is_draw else None),
                    match_date=m.match_date,
                    status=m.status,
                )
            )

    return PlayerDetailOut(**base.model_dump(), teams=teams, recent_matches=recent_matches)


@router.post("", response_model=PlayerOut, status_code=status.HTTP_201_CREATED)
def create_player(
    payload: PlayerCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    email_lower = payload.email.lower()
    if db.query(Player).filter(Player.email == email_lower).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A player with this email already exists.")

    if payload.preferred_sport_id is not None:
        if not db.query(Sport).filter(Sport.id == payload.preferred_sport_id).first():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Preferred sport not found.")

    try:
        user_id = None
        if payload.create_user_account:
            if db.query(User).filter(User.email == email_lower).first():
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="A user login with this email already exists.",
                )
            user = User(
                full_name=payload.full_name.strip(),
                email=email_lower,
                password_hash=hash_password(payload.password or "Player@123"),
                role="PLAYER",
                is_active=(payload.status == "Active"),
            )
            db.add(user)
            db.flush()
            user_id = user.id

        avatar = payload.profile_image or f"https://api.dicebear.com/9.x/initials/svg?seed={quote(payload.full_name.strip())}"
        player = Player(
            user_id=user_id,
            full_name=payload.full_name.strip(),
            email=email_lower,
            phone_number=payload.phone_number,
            age=payload.age,
            gender=payload.gender,
            city=payload.city.strip(),
            preferred_sport_id=payload.preferred_sport_id,
            profile_image=avatar,
            registration_date=payload.registration_date or date.today(),
            status=payload.status,
        )
        db.add(player)
        db.flush()

        log_activity(
            db,
            action="CREATE",
            entity_type="PLAYER",
            entity_id=player.id,
            user_id=admin.id,
            description=f"Registered player {player.full_name} ({player.city}).",
        )
        db.commit()
        db.refresh(player)
        return _serialize_player(player, db)
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to register player: {exc}") from exc


@router.put("/{player_id}", response_model=PlayerOut)
def update_player(
    player_id: int,
    payload: PlayerUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    player = db.query(Player).filter(Player.id == player_id).first()
    if not player:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Player not found.")

    is_admin = current_user.role == "ADMIN"
    if not is_admin and player.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only edit your own profile.")

    data = payload.model_dump(exclude_unset=True)
    if not is_admin and "status" in data:
        data.pop("status")

    if "email" in data and data["email"]:
        email_lower = data["email"].lower()
        dup = db.query(Player).filter(Player.email == email_lower, Player.id != player_id).first()
        if dup:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already used by another player.")
        data["email"] = email_lower

    if "preferred_sport_id" in data and data["preferred_sport_id"] is not None:
        if not db.query(Sport).filter(Sport.id == data["preferred_sport_id"]).first():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Preferred sport not found.")

    for key, val in data.items():
        setattr(player, key, val)

    if player.user:
        if "full_name" in data:
            player.user.full_name = player.full_name
        if "status" in data:
            player.user.is_active = player.status == "Active"

    log_activity(
        db,
        action="UPDATE",
        entity_type="PLAYER",
        entity_id=player.id,
        user_id=current_user.id,
        description=f"Updated player profile for {player.full_name}.",
    )
    db.commit()
    db.refresh(player)
    return _serialize_player(player, db)


@router.delete("/{player_id}", response_model=MessageResponse)
def delete_or_deactivate_player(
    player_id: int,
    hard_delete: bool = Query(default=False),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    player = db.query(Player).filter(Player.id == player_id).first()
    if not player:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Player not found.")

    if hard_delete:
        name = player.full_name
        db.delete(player)
        log_activity(
            db,
            action="DELETE",
            entity_type="PLAYER",
            entity_id=player_id,
            user_id=admin.id,
            description=f"Deleted player {name}.",
        )
        db.commit()
        return MessageResponse(message=f"Player '{name}' deleted permanently.")

    player.status = "Inactive"
    if player.user:
        player.user.is_active = False
    active_memberships = (
        db.query(TeamMember)
        .filter(TeamMember.player_id == player_id, TeamMember.is_active == True)  # noqa: E712
        .all()
    )
    for tm in active_memberships:
        tm.is_active = False

    log_activity(
        db,
        action="DEACTIVATE",
        entity_type="PLAYER",
        entity_id=player.id,
        user_id=admin.id,
        description=f"Deactivated player {player.full_name}.",
    )
    db.commit()
    return MessageResponse(message=f"Player '{player.full_name}' deactivated successfully.")
