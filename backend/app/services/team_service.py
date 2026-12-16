from datetime import datetime, timezone
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.player import Player
from app.models.sport import Sport
from app.models.team import Team, TeamMember
from app.schemas.team import TeamDetailOut, TeamMemberOut, TeamOut


def get_active_member_count(db: Session, team_id: int) -> int:
    return (
        db.query(func.count(TeamMember.id))
        .filter(TeamMember.team_id == team_id, TeamMember.is_active == True)  # noqa: E712
        .scalar()
        or 0
    )


def serialize_team(team: Team, db: Session) -> TeamOut:
    current_count = get_active_member_count(db, team.id)
    available = max(0, team.max_capacity - current_count)
    if current_count >= team.max_capacity:
        completion = "Full"
    elif current_count == 0:
        completion = "Open"
    else:
        completion = "Recruiting"

    return TeamOut(
        id=team.id,
        name=team.name,
        sport_id=team.sport_id,
        sport_name=team.sport.name if team.sport else "Unknown",
        captain_id=team.captain_id,
        captain_name=team.captain.full_name if team.captain else None,
        max_capacity=team.max_capacity,
        current_player_count=current_count,
        available_slots=available,
        completion_status=completion,
        capacity_display=f"{team.name}: {current_count}/{team.max_capacity} Players",
        description=team.description,
        created_date=team.created_date,
        status=team.status,
        created_at=team.created_at,
    )


def serialize_team_detail(team: Team, db: Session) -> TeamDetailOut:
    base = serialize_team(team, db)
    rows = (
        db.query(TeamMember, Player)
        .join(Player, TeamMember.player_id == Player.id)
        .filter(TeamMember.team_id == team.id, TeamMember.is_active == True)  # noqa: E712
        .order_by(TeamMember.joined_at.asc())
        .all()
    )
    members = [
        TeamMemberOut(
            id=tm.id,
            player_id=player.id,
            full_name=player.full_name,
            email=player.email,
            phone_number=player.phone_number,
            city=player.city,
            role_in_team=tm.role_in_team,
            is_captain=(team.captain_id == player.id),
            joined_at=tm.joined_at,
        )
        for tm, player in rows
    ]
    return TeamDetailOut(**base.model_dump(), members=members)


def assign_player_to_team(
    db: Session,
    team_id: int,
    player_id: int,
    role_in_team: str = "Player",
) -> TeamMember:
    """
    Atomically validate team capacity and single-active-team-per-sport rule,
    then add or reactivate the player in the team.
    """
    team = db.query(Team).filter(Team.id == team_id).with_for_update().first()
    if not team:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team not found.")
    if team.status != "Active":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Team '{team.name}' is not active.",
        )

    player = db.query(Player).filter(Player.id == player_id).first()
    if not player:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Player not found.")
    if player.status != "Active":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Player '{player.full_name}' is currently {player.status} and cannot join a team.",
        )

    sport = db.query(Sport).filter(Sport.id == team.sport_id).first()
    sport_name = sport.name if sport else "this sport"

    # Rule 1: Prevent same player from joining multiple active teams for the same sport
    existing_active = (
        db.query(TeamMember, Team)
        .join(Team, TeamMember.team_id == Team.id)
        .filter(
            TeamMember.player_id == player_id,
            TeamMember.sport_id == team.sport_id,
            TeamMember.is_active == True,  # noqa: E712
        )
        .first()
    )
    if existing_active:
        tm_row, existing_team = existing_active
        if existing_team.id == team.id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"{player.full_name} is already an active member of {team.name}.",
            )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"{player.full_name} is already an active member of '{existing_team.name}' for {sport_name}. "
            "A player cannot join multiple active teams for the same sport.",
        )

    # Rule 2: Enforce team maximum player capacity
    current_count = get_active_member_count(db, team.id)
    if current_count >= team.max_capacity:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Team '{team.name}' is already at full capacity ({current_count}/{team.max_capacity} Players).",
        )

    # Reactivate prior membership row if the player previously left this team
    prior = (
        db.query(TeamMember)
        .filter(TeamMember.team_id == team.id, TeamMember.player_id == player_id)
        .first()
    )
    if prior:
        prior.is_active = True
        prior.left_at = None
        prior.role_in_team = role_in_team
        prior.joined_at = datetime.now(timezone.utc)
        member = prior
    else:
        member = TeamMember(
            team_id=team.id,
            player_id=player_id,
            sport_id=team.sport_id,
            role_in_team=role_in_team,
            is_active=True,
        )
        db.add(member)

    if role_in_team.strip().lower() == "captain" and team.captain_id is None:
        team.captain_id = player_id

    db.flush()
    return member
