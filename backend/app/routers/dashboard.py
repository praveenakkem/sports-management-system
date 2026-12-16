from collections import defaultdict
from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_admin
from app.database import get_db
from app.models.activity import ActivityLog, SystemSetting
from app.models.match import Match
from app.models.player import Player
from app.models.sport import Sport
from app.models.team import Team, TeamJoinRequest
from app.models.tournament import Tournament, TournamentPoints, TournamentTeam
from app.models.user import User
from app.schemas.dashboard import (
    ActivityLogOut,
    DashboardChartsOut,
    DashboardStatsOut,
    PlayerRegistrationTrendItem,
    SettingItemOut,
    SettingsUpdate,
    SportDistributionItem,
    TournamentStatsItem,
)
from app.schemas.tournament import LeaderboardEntryOut
from app.services.activity_service import log_activity
from app.services.match_service import serialize_match

router = APIRouter(tags=["Dashboard, Leaderboard & Settings"])


@router.get("/api/dashboard/stats", response_model=DashboardStatsOut)
def get_dashboard_stats(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return DashboardStatsOut(
        total_sports=db.query(func.count(Sport.id)).scalar() or 0,
        total_players=db.query(func.count(Player.id)).scalar() or 0,
        total_teams=db.query(func.count(Team.id)).scalar() or 0,
        total_tournaments=db.query(func.count(Tournament.id)).scalar() or 0,
        upcoming_matches=(
            db.query(func.count(Match.id))
            .filter(Match.status.in_(["Scheduled", "Ongoing"]))
            .scalar()
            or 0
        ),
        completed_matches=(
            db.query(func.count(Match.id))
            .filter(Match.status == "Completed")
            .scalar()
            or 0
        ),
        pending_team_requests=(
            db.query(func.count(TeamJoinRequest.id))
            .filter(TeamJoinRequest.status == "Pending")
            .scalar()
            or 0
        ),
    )


@router.get("/api/dashboard/charts", response_model=DashboardChartsOut)
def get_dashboard_charts(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    # 1. Sports distribution (players + teams per sport)
    sports = db.query(Sport).order_by(Sport.name.asc()).all()
    sports_distribution = []
    for sport in sports:
        p_count = db.query(func.count(Player.id)).filter(Player.preferred_sport_id == sport.id).scalar() or 0
        t_count = db.query(func.count(Team.id)).filter(Team.sport_id == sport.id).scalar() or 0
        sports_distribution.append(
            SportDistributionItem(
                sport_name=sport.name,
                players_count=p_count,
                teams_count=t_count,
            )
        )

    # 2. Player registration trend by month (grouped cleanly in Python for DB portability)
    reg_dates = db.query(Player.registration_date).order_by(Player.registration_date.asc()).all()
    month_counts: dict[str, int] = defaultdict(int)
    for (reg_date,) in reg_dates:
        if reg_date:
            month_counts[reg_date.strftime("%Y-%m")] += 1
    player_registrations = [
        PlayerRegistrationTrendItem(month=m, registrations=c)
        for m, c in sorted(month_counts.items())
    ]

    # 3. Tournament statistics
    tournaments = db.query(Tournament).order_by(Tournament.start_date.desc()).limit(6).all()
    tournament_statistics = []
    for t in tournaments:
        reg_teams = (
            db.query(func.count(TournamentTeam.id))
            .filter(TournamentTeam.tournament_id == t.id, TournamentTeam.status == "Registered")
            .scalar()
            or 0
        )
        total_m = db.query(func.count(Match.id)).filter(Match.tournament_id == t.id).scalar() or 0
        comp_m = (
            db.query(func.count(Match.id))
            .filter(Match.tournament_id == t.id, Match.status == "Completed")
            .scalar()
            or 0
        )
        tournament_statistics.append(
            TournamentStatsItem(
                tournament_id=t.id,
                name=t.name,
                sport_name=t.sport.name if t.sport else "Unknown",
                status=t.status,
                registered_teams=reg_teams,
                max_teams=t.max_teams,
                completed_matches=comp_m,
                total_matches=total_m,
            )
        )

    # 4. Upcoming matches list
    upcoming = (
        db.query(Match)
        .filter(Match.status.in_(["Scheduled", "Ongoing"]))
        .order_by(Match.match_date.asc(), Match.match_time.asc())
        .limit(6)
        .all()
    )

    return DashboardChartsOut(
        sports_distribution=sports_distribution,
        player_registrations=player_registrations,
        tournament_statistics=tournament_statistics,
        upcoming_matches_list=[serialize_match(m) for m in upcoming],
    )


@router.get("/api/dashboard/recent-activities", response_model=List[ActivityLogOut])
def get_recent_activities(
    limit: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    logs = (
        db.query(ActivityLog)
        .order_by(ActivityLog.created_at.desc(), ActivityLog.id.desc())
        .limit(limit)
        .all()
    )
    return [
        ActivityLogOut(
            id=log.id,
            user_id=log.user_id,
            user_name=log.user.full_name if log.user else "System",
            action=log.action,
            entity_type=log.entity_type,
            entity_id=log.entity_id,
            description=log.description,
            created_at=log.created_at,
        )
        for log in logs
    ]


@router.get("/api/leaderboard", response_model=List[LeaderboardEntryOut])
def get_global_leaderboard(
    tournament_id: Optional[int] = Query(default=None),
    sport_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = (
        db.query(TournamentPoints, Tournament, Team, Sport)
        .join(Tournament, TournamentPoints.tournament_id == Tournament.id)
        .join(Team, TournamentPoints.team_id == Team.id)
        .join(Sport, Tournament.sport_id == Sport.id)
    )
    if tournament_id is not None:
        query = query.filter(Tournament.id == tournament_id)
    if sport_id is not None:
        query = query.filter(Tournament.sport_id == sport_id)

    rows = query.all()
    rows_sorted = sorted(
        rows,
        key=lambda r: (
            -r[0].points,
            -r[0].wins,
            -(r[0].score_for - r[0].score_against),
            r[2].name,
        ),
    )
    return [
        LeaderboardEntryOut(
            rank=idx + 1,
            tournament_id=t.id,
            tournament_name=t.name,
            team_id=team.id,
            team_name=team.name,
            sport_name=sport.name,
            matches_played=tp.matches_played,
            wins=tp.wins,
            losses=tp.losses,
            draws=tp.draws,
            points=tp.points,
            score_for=tp.score_for,
            score_against=tp.score_against,
            score_diff=tp.score_for - tp.score_against,
        )
        for idx, (tp, t, team, sport) in enumerate(rows_sorted)
    ]


@router.get("/api/settings", response_model=List[SettingItemOut])
def get_settings(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    rows = db.query(SystemSetting).order_by(SystemSetting.setting_key.asc()).all()
    return [
        SettingItemOut(
            setting_key=r.setting_key,
            setting_value=r.setting_value,
            description=r.description,
        )
        for r in rows
    ]


@router.put("/api/settings", response_model=List[SettingItemOut])
def update_settings(
    payload: SettingsUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    updates = {
        "default_win_points": (str(payload.default_win_points), "Default points awarded for a match win"),
        "default_draw_points": (str(payload.default_draw_points), "Default points awarded for a drawn match"),
        "default_loss_points": (str(payload.default_loss_points), "Default points awarded for a match loss"),
        "allow_player_registration": (
            "true" if payload.allow_player_registration else "false",
            "Allow new players to self-register",
        ),
        "max_pending_requests_per_player": (
            str(payload.max_pending_requests_per_player),
            "Maximum concurrent pending team join requests per player",
        ),
    }

    for key, (val, desc) in updates.items():
        row = db.query(SystemSetting).filter(SystemSetting.setting_key == key).first()
        if row:
            row.setting_value = val
        else:
            db.add(SystemSetting(setting_key=key, setting_value=val, description=desc))

    log_activity(
        db,
        action="SETTINGS",
        entity_type="SYSTEM",
        user_id=admin.id,
        description="Updated global scoring rules and registration settings.",
    )
    db.commit()
    return get_settings(db, admin)
