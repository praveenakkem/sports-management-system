from datetime import date, datetime, timezone
import math
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_admin
from app.database import get_db
from app.models.player import Player
from app.models.sport import Sport
from app.models.team import Team, TeamMember
from app.models.user import User
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.team import (
    TeamCaptainAssign,
    TeamCreate,
    TeamDetailOut,
    TeamMemberAdd,
    TeamOut,
    TeamUpdate,
)
from app.services.activity_service import log_activity
from app.services.team_service import (
    assign_player_to_team,
    get_active_member_count,
    serialize_team,
    serialize_team_detail,
)

router = APIRouter(prefix="/api/teams", tags=["Teams"])


@router.get("", response_model=PaginatedResponse[TeamOut])
def list_teams(
    search: Optional[str] = Query(default=None),
    sport_id: Optional[int] = Query(default=None),
    team_status: Optional[str] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = db.query(Team)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter((Team.name.ilike(term)) | (Team.description.ilike(term)))
    if sport_id is not None:
        query = query.filter(Team.sport_id == sport_id)
    if team_status and team_status != "All":
        query = query.filter(Team.status == team_status)

    total = query.count()
    total_pages = max(1, math.ceil(total / page_size))
    teams = (
        query.order_by(Team.created_at.desc(), Team.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return PaginatedResponse[TeamOut](
        items=[serialize_team(t, db) for t in teams],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/{team_id}", response_model=TeamDetailOut)
def get_team(team_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team not found.")
    return serialize_team_detail(team, db)


@router.post("", response_model=TeamOut, status_code=status.HTTP_201_CREATED)
def create_team(
    payload: TeamCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    sport = db.query(Sport).filter(Sport.id == payload.sport_id).first()
    if not sport:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sport not found.")

    dup = (
        db.query(Team)
        .filter(func.lower(Team.name) == payload.name.strip().lower(), Team.sport_id == payload.sport_id)
        .first()
    )
    if dup:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A team named '{payload.name}' already exists for {sport.name}.",
        )

    capacity = payload.max_capacity if payload.max_capacity is not None else sport.players_required_per_team
    if capacity > sport.max_players_allowed:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Team capacity ({capacity}) cannot exceed {sport.name}'s maximum allowed players ({sport.max_players_allowed}).",
        )

    try:
        team = Team(
            name=payload.name.strip(),
            sport_id=payload.sport_id,
            captain_id=None,
            max_capacity=capacity,
            description=payload.description,
            created_date=payload.created_date or date.today(),
            status=payload.status,
        )
        db.add(team)
        db.flush()

        if payload.captain_id is not None:
            assign_player_to_team(db, team.id, payload.captain_id, role_in_team="Captain")
            team.captain_id = payload.captain_id

        log_activity(
            db,
            action="CREATE",
            entity_type="TEAM",
            entity_id=team.id,
            user_id=admin.id,
            description=f"Created team '{team.name}' for {sport.name} (capacity: {team.max_capacity}).",
        )
        db.commit()
        db.refresh(team)
        return serialize_team(team, db)
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to create team: {exc}") from exc


@router.put("/{team_id}", response_model=TeamOut)
def update_team(
    team_id: int,
    payload: TeamUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team not found.")

    data = payload.model_dump(exclude_unset=True)
    if "name" in data and data["name"]:
        dup = (
            db.query(Team)
            .filter(
                func.lower(Team.name) == data["name"].strip().lower(),
                Team.sport_id == team.sport_id,
                Team.id != team_id,
            )
            .first()
        )
        if dup:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Another team with this name exists for this sport.")
        data["name"] = data["name"].strip()

    if "max_capacity" in data and data["max_capacity"] is not None:
        sport = team.sport
        if sport and data["max_capacity"] > sport.max_players_allowed:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Capacity cannot exceed {sport.name}'s maximum ({sport.max_players_allowed}).",
            )
        current_count = get_active_member_count(db, team_id)
        if data["max_capacity"] < current_count:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Capacity ({data['max_capacity']}) cannot be less than current active members ({current_count}).",
            )

    if "captain_id" in data and data["captain_id"] is not None:
        is_member = (
            db.query(TeamMember)
            .filter(
                TeamMember.team_id == team_id,
                TeamMember.player_id == data["captain_id"],
                TeamMember.is_active == True,  # noqa: E712
            )
            .first()
        )
        if not is_member:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Captain must be an active member of the team.",
            )

    for key, val in data.items():
        setattr(team, key, val)

    log_activity(
        db,
        action="UPDATE",
        entity_type="TEAM",
        entity_id=team.id,
        user_id=admin.id,
        description=f"Updated team '{team.name}'.",
    )
    db.commit()
    db.refresh(team)
    return serialize_team(team, db)


@router.delete("/{team_id}", response_model=MessageResponse)
def delete_team(
    team_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team not found.")

    name = team.name
    try:
        db.delete(team)
        log_activity(
            db,
            action="DELETE",
            entity_type="TEAM",
            entity_id=team_id,
            user_id=admin.id,
            description=f"Deleted team '{name}'.",
        )
        db.commit()
        return MessageResponse(message=f"Team '{name}' deleted successfully.")
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete team because it has scheduled or completed matches. Set its status to Inactive instead.",
        )


@router.post("/{team_id}/members", response_model=TeamDetailOut, status_code=status.HTTP_201_CREATED)
def add_member_to_team(
    team_id: int,
    payload: TeamMemberAdd,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    try:
        assign_player_to_team(db, team_id=team_id, player_id=payload.player_id, role_in_team=payload.role_in_team)
        team = db.query(Team).filter(Team.id == team_id).first()
        player = db.query(Player).filter(Player.id == payload.player_id).first()
        log_activity(
            db,
            action="ASSIGN",
            entity_type="TEAM",
            entity_id=team_id,
            user_id=admin.id,
            description=f"Assigned {player.full_name} to team '{team.name}' as {payload.role_in_team}.",
        )
        db.commit()
        db.refresh(team)
        return serialize_team_detail(team, db)
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to assign member: {exc}") from exc


@router.delete("/{team_id}/members/{player_id}", response_model=TeamDetailOut)
def remove_member_from_team(
    team_id: int,
    player_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team not found.")

    member = (
        db.query(TeamMember)
        .filter(
            TeamMember.team_id == team_id,
            TeamMember.player_id == player_id,
            TeamMember.is_active == True,  # noqa: E712
        )
        .first()
    )
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Active team member not found.")

    member.is_active = False
    member.left_at = datetime.now(timezone.utc)
    if team.captain_id == player_id:
        team.captain_id = None

    player = db.query(Player).filter(Player.id == player_id).first()
    log_activity(
        db,
        action="REMOVE",
        entity_type="TEAM",
        entity_id=team_id,
        user_id=admin.id,
        description=f"Removed {player.full_name if player else player_id} from '{team.name}'.",
    )
    db.commit()
    db.refresh(team)
    return serialize_team_detail(team, db)


@router.put("/{team_id}/captain", response_model=TeamDetailOut)
def assign_team_captain(
    team_id: int,
    payload: TeamCaptainAssign,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team not found.")

    member = (
        db.query(TeamMember)
        .filter(
            TeamMember.team_id == team_id,
            TeamMember.player_id == payload.player_id,
            TeamMember.is_active == True,  # noqa: E712
        )
        .first()
    )
    if not member:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only an active member of this team can be assigned as captain.",
        )

    # Demote previous captain label if set
    if team.captain_id and team.captain_id != payload.player_id:
        prev = (
            db.query(TeamMember)
            .filter(TeamMember.team_id == team_id, TeamMember.player_id == team.captain_id, TeamMember.is_active == True)  # noqa: E712
            .first()
        )
        if prev and prev.role_in_team == "Captain":
            prev.role_in_team = "Player"

    team.captain_id = payload.player_id
    member.role_in_team = "Captain"
    player = db.query(Player).filter(Player.id == payload.player_id).first()

    log_activity(
        db,
        action="CAPTAIN",
        entity_type="TEAM",
        entity_id=team.id,
        user_id=admin.id,
        description=f"Assigned {player.full_name} as captain of '{team.name}'.",
    )
    db.commit()
    db.refresh(team)
    return serialize_team_detail(team, db)
