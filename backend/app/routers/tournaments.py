import math
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_admin
from app.database import get_db
from app.models.match import Match
from app.models.sport import Sport
from app.models.team import Team
from app.models.tournament import Tournament, TournamentPoints, TournamentTeam
from app.models.user import User
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.tournament import (
    LeaderboardEntryOut,
    ParticipatingTeamOut,
    TournamentCreate,
    TournamentDetailOut,
    TournamentOut,
    TournamentRegisterTeam,
    TournamentUpdate,
)
from app.services.activity_service import log_activity
from app.services.team_service import get_active_member_count

router = APIRouter(prefix="/api/tournaments", tags=["Tournaments"])


def _serialize_tournament(t: Tournament, db: Session) -> TournamentOut:
    reg_count = (
        db.query(func.count(TournamentTeam.id))
        .filter(
            TournamentTeam.tournament_id == t.id,
            TournamentTeam.status == "Registered",
        )
        .scalar()
        or 0
    )
    total_matches = db.query(func.count(Match.id)).filter(Match.tournament_id == t.id).scalar() or 0
    completed_matches = (
        db.query(func.count(Match.id))
        .filter(Match.tournament_id == t.id, Match.status == "Completed")
        .scalar()
        or 0
    )
    progress = int((completed_matches / total_matches) * 100) if total_matches > 0 else (100 if t.status == "Completed" else 0)

    return TournamentOut(
        id=t.id,
        name=t.name,
        sport_id=t.sport_id,
        sport_name=t.sport.name if t.sport else "Unknown",
        start_date=t.start_date,
        end_date=t.end_date,
        venue=t.venue,
        description=t.description,
        max_teams=t.max_teams,
        registration_deadline=t.registration_deadline,
        status=t.status,
        win_points=t.win_points,
        draw_points=t.draw_points,
        loss_points=t.loss_points,
        registered_teams_count=reg_count,
        matches_count=total_matches,
        completed_matches_count=completed_matches,
        progress_percentage=progress,
        created_at=t.created_at,
    )


@router.get("", response_model=PaginatedResponse[TournamentOut])
def list_tournaments(
    search: Optional[str] = Query(default=None),
    sport_id: Optional[int] = Query(default=None),
    tournament_status: Optional[str] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = db.query(Tournament)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter((Tournament.name.ilike(term)) | (Tournament.venue.ilike(term)))
    if sport_id is not None:
        query = query.filter(Tournament.sport_id == sport_id)
    if tournament_status and tournament_status != "All":
        query = query.filter(Tournament.status == tournament_status)

    total = query.count()
    total_pages = max(1, math.ceil(total / page_size))
    items = (
        query.order_by(Tournament.start_date.desc(), Tournament.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return PaginatedResponse[TournamentOut](
        items=[_serialize_tournament(t, db) for t in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/{tournament_id}", response_model=TournamentDetailOut)
def get_tournament(tournament_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    t = db.query(Tournament).filter(Tournament.id == tournament_id).first()
    if not t:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tournament not found.")

    base = _serialize_tournament(t, db)
    entries = (
        db.query(TournamentTeam, Team)
        .join(Team, TournamentTeam.team_id == Team.id)
        .filter(TournamentTeam.tournament_id == tournament_id, TournamentTeam.status == "Registered")
        .order_by(TournamentTeam.registered_at.asc())
        .all()
    )
    teams = [
        ParticipatingTeamOut(
            team_id=team.id,
            team_name=team.name,
            captain_name=team.captain.full_name if team.captain else None,
            member_count=get_active_member_count(db, team.id),
            max_capacity=team.max_capacity,
            status=entry.status,
            registered_at=entry.registered_at,
        )
        for entry, team in entries
    ]
    return TournamentDetailOut(**base.model_dump(), participating_teams=teams)


@router.post("", response_model=TournamentOut, status_code=status.HTTP_201_CREATED)
def create_tournament(
    payload: TournamentCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    sport = db.query(Sport).filter(Sport.id == payload.sport_id).first()
    if not sport:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sport not found.")

    t = Tournament(
        name=payload.name.strip(),
        sport_id=payload.sport_id,
        start_date=payload.start_date,
        end_date=payload.end_date,
        venue=payload.venue.strip(),
        description=payload.description,
        max_teams=payload.max_teams,
        registration_deadline=payload.registration_deadline,
        status=payload.status,
        win_points=payload.win_points,
        draw_points=payload.draw_points,
        loss_points=payload.loss_points,
    )
    db.add(t)
    db.flush()
    log_activity(
        db,
        action="CREATE",
        entity_type="TOURNAMENT",
        entity_id=t.id,
        user_id=admin.id,
        description=f"Created tournament '{t.name}' ({sport.name}).",
    )
    db.commit()
    db.refresh(t)
    return _serialize_tournament(t, db)


@router.put("/{tournament_id}", response_model=TournamentOut)
def update_tournament(
    tournament_id: int,
    payload: TournamentUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    t = db.query(Tournament).filter(Tournament.id == tournament_id).first()
    if not t:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tournament not found.")

    data = payload.model_dump(exclude_unset=True)
    start = data.get("start_date", t.start_date)
    end = data.get("end_date", t.end_date)
    deadline = data.get("registration_deadline", t.registration_deadline)
    if end < start:
        raise HTTPException(status_code=422, detail="end_date must be on or after start_date.")
    if deadline > end:
        raise HTTPException(status_code=422, detail="registration_deadline cannot be after end_date.")

    for key, val in data.items():
        setattr(t, key, val)

    log_activity(
        db,
        action="UPDATE",
        entity_type="TOURNAMENT",
        entity_id=t.id,
        user_id=admin.id,
        description=f"Updated tournament '{t.name}' (status: {t.status}).",
    )
    db.commit()
    db.refresh(t)
    return _serialize_tournament(t, db)


@router.delete("/{tournament_id}", response_model=MessageResponse)
def delete_tournament(
    tournament_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    t = db.query(Tournament).filter(Tournament.id == tournament_id).first()
    if not t:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tournament not found.")

    name = t.name
    db.delete(t)
    log_activity(
        db,
        action="DELETE",
        entity_type="TOURNAMENT",
        entity_id=tournament_id,
        user_id=admin.id,
        description=f"Deleted tournament '{name}'.",
    )
    db.commit()
    return MessageResponse(message=f"Tournament '{name}' deleted successfully.")


@router.post("/{tournament_id}/teams", response_model=TournamentDetailOut, status_code=status.HTTP_201_CREATED)
def register_team_in_tournament(
    tournament_id: int,
    payload: TournamentRegisterTeam,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    t = db.query(Tournament).filter(Tournament.id == tournament_id).first()
    if not t:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tournament not found.")
    if t.status in ("Completed", "Cancelled"):
        raise HTTPException(status_code=400, detail=f"Cannot register teams to a {t.status.lower()} tournament.")

    team = db.query(Team).filter(Team.id == payload.team_id).first()
    if not team:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team not found.")
    if team.sport_id != t.sport_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Team '{team.name}' plays {team.sport.name}, which does not match tournament sport {t.sport.name}.",
        )

    current_count = (
        db.query(func.count(TournamentTeam.id))
        .filter(TournamentTeam.tournament_id == tournament_id, TournamentTeam.status == "Registered")
        .scalar()
        or 0
    )
    if current_count >= t.max_teams:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Tournament '{t.name}' has reached its maximum team limit ({t.max_teams}).",
        )

    existing = (
        db.query(TournamentTeam)
        .filter(TournamentTeam.tournament_id == tournament_id, TournamentTeam.team_id == payload.team_id)
        .first()
    )
    if existing and existing.status == "Registered":
        raise HTTPException(status_code=409, detail=f"Team '{team.name}' is already registered in this tournament.")

    if existing:
        existing.status = "Registered"
    else:
        db.add(TournamentTeam(tournament_id=tournament_id, team_id=payload.team_id, status="Registered"))

    tp = (
        db.query(TournamentPoints)
        .filter(TournamentPoints.tournament_id == tournament_id, TournamentPoints.team_id == payload.team_id)
        .first()
    )
    if not tp:
        db.add(TournamentPoints(tournament_id=tournament_id, team_id=payload.team_id))

    log_activity(
        db,
        action="REGISTER_TEAM",
        entity_type="TOURNAMENT",
        entity_id=t.id,
        user_id=admin.id,
        description=f"Registered '{team.name}' in tournament '{t.name}'.",
    )
    db.commit()
    return get_tournament(tournament_id, db, admin)


@router.delete("/{tournament_id}/teams/{team_id}", response_model=TournamentDetailOut)
def remove_team_from_tournament(
    tournament_id: int,
    team_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    entry = (
        db.query(TournamentTeam)
        .filter(
            TournamentTeam.tournament_id == tournament_id,
            TournamentTeam.team_id == team_id,
            TournamentTeam.status == "Registered",
        )
        .first()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Team registration not found in this tournament.")

    entry.status = "Withdrawn"
    log_activity(
        db,
        action="WITHDRAW_TEAM",
        entity_type="TOURNAMENT",
        entity_id=tournament_id,
        user_id=admin.id,
        description=f"Withdrew team ID {team_id} from tournament ID {tournament_id}.",
    )
    db.commit()
    return get_tournament(tournament_id, db, admin)


@router.get("/{tournament_id}/leaderboard", response_model=List[LeaderboardEntryOut])
def get_tournament_leaderboard(
    tournament_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    t = db.query(Tournament).filter(Tournament.id == tournament_id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found.")

    rows = (
        db.query(TournamentPoints, Team)
        .join(Team, TournamentPoints.team_id == Team.id)
        .filter(TournamentPoints.tournament_id == tournament_id)
        .all()
    )
    rows_sorted = sorted(
        rows,
        key=lambda r: (
            -r[0].points,
            -r[0].wins,
            -(r[0].score_for - r[0].score_against),
            r[1].name,
        ),
    )
    return [
        LeaderboardEntryOut(
            rank=idx + 1,
            tournament_id=t.id,
            tournament_name=t.name,
            team_id=team.id,
            team_name=team.name,
            sport_name=t.sport.name if t.sport else "Unknown",
            matches_played=tp.matches_played,
            wins=tp.wins,
            losses=tp.losses,
            draws=tp.draws,
            points=tp.points,
            score_for=tp.score_for,
            score_against=tp.score_against,
            score_diff=tp.score_for - tp.score_against,
        )
        for idx, (tp, team) in enumerate(rows_sorted)
    ]
