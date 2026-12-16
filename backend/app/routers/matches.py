import math
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_admin
from app.database import get_db
from app.models.match import Match
from app.models.sport import Sport
from app.models.team import Team
from app.models.tournament import Tournament, TournamentTeam
from app.models.user import User
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.match import MatchCreate, MatchOut, MatchResultSubmit, MatchUpdate
from app.services.activity_service import log_activity
from app.services.match_service import (
    check_schedule_conflict,
    recalculate_tournament_standings,
    serialize_match,
)

router = APIRouter(prefix="/api/matches", tags=["Matches"])


@router.get("", response_model=PaginatedResponse[MatchOut])
def list_matches(
    search: Optional[str] = Query(default=None),
    sport_id: Optional[int] = Query(default=None),
    tournament_id: Optional[int] = Query(default=None),
    match_status: Optional[str] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = db.query(Match)
    if sport_id is not None:
        query = query.filter(Match.sport_id == sport_id)
    if tournament_id is not None:
        query = query.filter(Match.tournament_id == tournament_id)
    if match_status and match_status != "All":
        query = query.filter(Match.status == match_status)
    if search:
        term = f"%{search.strip()}%"
        matching_teams = [t.id for t in db.query(Team.id).filter(Team.name.ilike(term)).all()]
        query = query.filter(
            (Match.venue.ilike(term))
            | (Match.team_a_id.in_(matching_teams))
            | (Match.team_b_id.in_(matching_teams))
        )

    total = query.count()
    total_pages = max(1, math.ceil(total / page_size))
    matches = (
        query.order_by(Match.match_date.desc(), Match.match_time.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return PaginatedResponse[MatchOut](
        items=[serialize_match(m) for m in matches],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/{match_id}", response_model=MatchOut)
def get_match(match_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found.")
    return serialize_match(match)


@router.post("", response_model=MatchOut, status_code=status.HTTP_201_CREATED)
def schedule_match(
    payload: MatchCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    if payload.team_a_id == payload.team_b_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="A team cannot be scheduled against itself.",
        )

    sport = db.query(Sport).filter(Sport.id == payload.sport_id).first()
    if not sport:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sport not found.")

    team_a = db.query(Team).filter(Team.id == payload.team_a_id).first()
    team_b = db.query(Team).filter(Team.id == payload.team_b_id).first()
    if not team_a or not team_b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Both teams must exist.")
    if team_a.sport_id != payload.sport_id or team_b.sport_id != payload.sport_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Both teams must belong to {sport.name}.",
        )

    if payload.tournament_id is not None:
        tournament = db.query(Tournament).filter(Tournament.id == payload.tournament_id).first()
        if not tournament:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tournament not found.")
        if tournament.sport_id != payload.sport_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Tournament sport does not match selected sport.",
            )
        for tid, tname in ((team_a.id, team_a.name), (team_b.id, team_b.name)):
            reg = (
                db.query(TournamentTeam)
                .filter(
                    TournamentTeam.tournament_id == tournament.id,
                    TournamentTeam.team_id == tid,
                    TournamentTeam.status == "Registered",
                )
                .first()
            )
            if not reg:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Team '{tname}' is not registered in tournament '{tournament.name}'.",
                )

    check_schedule_conflict(
        db,
        team_ids=[team_a.id, team_b.id],
        match_date=payload.match_date,
        match_time=payload.match_time,
    )

    match = Match(
        tournament_id=payload.tournament_id,
        sport_id=payload.sport_id,
        team_a_id=payload.team_a_id,
        team_b_id=payload.team_b_id,
        match_date=payload.match_date,
        match_time=payload.match_time,
        venue=payload.venue.strip(),
        status="Scheduled",
        notes=payload.notes,
    )
    db.add(match)
    db.flush()
    log_activity(
        db,
        action="SCHEDULE",
        entity_type="MATCH",
        entity_id=match.id,
        user_id=admin.id,
        description=f"Scheduled {team_a.name} vs {team_b.name} on {payload.match_date} at {payload.match_time.strftime('%H:%M')}.",
    )
    db.commit()
    db.refresh(match)
    return serialize_match(match)


@router.put("/{match_id}", response_model=MatchOut)
def update_match(
    match_id: int,
    payload: MatchUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found.")

    data = payload.model_dump(exclude_unset=True)
    new_date = data.get("match_date", match.match_date)
    new_time = data.get("match_time", match.match_time)
    new_status = data.get("status", match.status)

    if new_status in ("Scheduled", "Ongoing"):
        check_schedule_conflict(
            db,
            team_ids=[match.team_a_id, match.team_b_id],
            match_date=new_date,
            match_time=new_time,
            exclude_match_id=match.id,
        )

    for key, val in data.items():
        setattr(match, key, val)

    log_activity(
        db,
        action="UPDATE",
        entity_type="MATCH",
        entity_id=match.id,
        user_id=admin.id,
        description=f"Updated match {match.team_a.name} vs {match.team_b.name} ({match.status}).",
    )
    db.commit()
    db.refresh(match)
    return serialize_match(match)


@router.post("/{match_id}/result", response_model=MatchOut)
def record_match_result(
    match_id: int,
    payload: MatchResultSubmit,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found.")
    if match.status == "Cancelled":
        raise HTTPException(status_code=400, detail="Cannot record result for a cancelled match.")

    try:
        match.team_a_score = payload.team_a_score
        match.team_b_score = payload.team_b_score
        if payload.notes is not None:
            match.notes = payload.notes

        if payload.team_a_score > payload.team_b_score:
            match.winner_team_id = match.team_a_id
            match.is_draw = False
            outcome_text = f"{match.team_a.name} defeated {match.team_b.name} ({payload.team_a_score}-{payload.team_b_score})"
        elif payload.team_b_score > payload.team_a_score:
            match.winner_team_id = match.team_b_id
            match.is_draw = False
            outcome_text = f"{match.team_b.name} defeated {match.team_a.name} ({payload.team_b_score}-{payload.team_a_score})"
        else:
            match.winner_team_id = None
            match.is_draw = True
            outcome_text = f"{match.team_a.name} drew with {match.team_b.name} ({payload.team_a_score}-{payload.team_b_score})"

        match.status = "Completed"
        db.flush()

        if match.tournament_id is not None:
            recalculate_tournament_standings(db, match.tournament_id)

        log_activity(
            db,
            action="RESULT",
            entity_type="MATCH",
            entity_id=match.id,
            user_id=admin.id,
            description=f"Recorded result: {outcome_text}.",
        )
        db.commit()
        db.refresh(match)
        return serialize_match(match)
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to record result: {exc}") from exc


@router.delete("/{match_id}", response_model=MessageResponse)
def delete_match(
    match_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found.")

    tournament_id = match.tournament_id
    summary = f"{match.team_a.name} vs {match.team_b.name}"
    db.delete(match)
    db.flush()

    if tournament_id is not None:
        recalculate_tournament_standings(db, tournament_id)

    log_activity(
        db,
        action="DELETE",
        entity_type="MATCH",
        entity_id=match_id,
        user_id=admin.id,
        description=f"Deleted match {summary}.",
    )
    db.commit()
    return MessageResponse(message=f"Match '{summary}' deleted successfully.")
