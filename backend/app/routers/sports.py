import math
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_admin
from app.database import get_db
from app.models.player import Player
from app.models.sport import Sport
from app.models.team import Team
from app.models.user import User
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.sport import SportCreate, SportOut, SportUpdate
from app.services.activity_service import log_activity

router = APIRouter(prefix="/api/sports", tags=["Sports"])


def _serialize_sport(sport: Sport, db: Session) -> SportOut:
    teams_count = db.query(func.count(Team.id)).filter(Team.sport_id == sport.id).scalar() or 0
    players_count = db.query(func.count(Player.id)).filter(Player.preferred_sport_id == sport.id).scalar() or 0
    return SportOut(
        id=sport.id,
        name=sport.name,
        description=sport.description,
        category=sport.category,
        players_required_per_team=sport.players_required_per_team,
        max_players_allowed=sport.max_players_allowed,
        sport_type=sport.sport_type,
        status=sport.status,
        teams_count=teams_count,
        players_count=players_count,
        created_at=sport.created_at,
        updated_at=sport.updated_at,
    )


@router.get("", response_model=PaginatedResponse[SportOut])
def list_sports(
    search: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    sport_status: Optional[str] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = db.query(Sport)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            (Sport.name.ilike(term)) | (Sport.description.ilike(term)) | (Sport.category.ilike(term))
        )
    if category and category != "All":
        query = query.filter(Sport.category == category)
    if sport_status and sport_status != "All":
        query = query.filter(Sport.status == sport_status)

    total = query.count()
    total_pages = max(1, math.ceil(total / page_size))
    sports = (
        query.order_by(Sport.name.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return PaginatedResponse[SportOut](
        items=[_serialize_sport(s, db) for s in sports],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/categories")
def list_sport_categories(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    rows = db.query(Sport.category).distinct().order_by(Sport.category.asc()).all()
    return [r[0] for r in rows]


@router.get("/{sport_id}", response_model=SportOut)
def get_sport(sport_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    sport = db.query(Sport).filter(Sport.id == sport_id).first()
    if not sport:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sport not found.")
    return _serialize_sport(sport, db)


@router.post("", response_model=SportOut, status_code=status.HTTP_201_CREATED)
def create_sport(
    payload: SportCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    existing = db.query(Sport).filter(func.lower(Sport.name) == payload.name.strip().lower()).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A sport with this name already exists.")

    sport = Sport(
        name=payload.name.strip(),
        description=payload.description,
        category=payload.category.strip(),
        players_required_per_team=payload.players_required_per_team,
        max_players_allowed=payload.max_players_allowed,
        sport_type=payload.sport_type,
        status=payload.status,
    )
    db.add(sport)
    db.flush()
    log_activity(
        db,
        action="CREATE",
        entity_type="SPORT",
        entity_id=sport.id,
        user_id=admin.id,
        description=f"Added sport {sport.name} ({sport.players_required_per_team} required / {sport.max_players_allowed} max players).",
    )
    db.commit()
    db.refresh(sport)
    return _serialize_sport(sport, db)


@router.put("/{sport_id}", response_model=SportOut)
def update_sport(
    sport_id: int,
    payload: SportUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    sport = db.query(Sport).filter(Sport.id == sport_id).first()
    if not sport:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sport not found.")

    data = payload.model_dump(exclude_unset=True)
    if "name" in data and data["name"]:
        dup = (
            db.query(Sport)
            .filter(func.lower(Sport.name) == data["name"].strip().lower(), Sport.id != sport_id)
            .first()
        )
        if dup:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Another sport with this name already exists.")
        data["name"] = data["name"].strip()

    req_players = data.get("players_required_per_team", sport.players_required_per_team)
    max_players = data.get("max_players_allowed", sport.max_players_allowed)
    if max_players < req_players:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="max_players_allowed must be greater than or equal to players_required_per_team.",
        )

    for key, val in data.items():
        setattr(sport, key, val)

    log_activity(
        db,
        action="UPDATE",
        entity_type="SPORT",
        entity_id=sport.id,
        user_id=admin.id,
        description=f"Updated sport {sport.name}.",
    )
    db.commit()
    db.refresh(sport)
    return _serialize_sport(sport, db)


@router.delete("/{sport_id}", response_model=MessageResponse)
def delete_sport(
    sport_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    sport = db.query(Sport).filter(Sport.id == sport_id).first()
    if not sport:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sport not found.")

    linked_teams = db.query(func.count(Team.id)).filter(Team.sport_id == sport_id).scalar() or 0
    if linked_teams > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete sport because teams are associated with it. Deactivate it instead.",
        )

    sport_name = sport.name
    db.delete(sport)
    log_activity(
        db,
        action="DELETE",
        entity_type="SPORT",
        entity_id=sport_id,
        user_id=admin.id,
        description=f"Deleted sport {sport_name}.",
    )
    db.commit()
    return MessageResponse(message=f"Sport '{sport_name}' deleted successfully.")
