from datetime import date, datetime, time
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.match import Match
from app.models.tournament import Tournament, TournamentPoints, TournamentTeam
from app.schemas.match import MatchOut


def serialize_match(match: Match) -> MatchOut:
    loser_name = None
    if match.status == "Completed" and not match.is_draw and match.winner_team_id:
        loser_name = (
            match.team_b.name if match.winner_team_id == match.team_a_id else match.team_a.name
        )

    return MatchOut(
        id=match.id,
        tournament_id=match.tournament_id,
        tournament_name=match.tournament.name if match.tournament else "Friendly Match",
        sport_id=match.sport_id,
        sport_name=match.sport.name if match.sport else "Unknown",
        team_a_id=match.team_a_id,
        team_a_name=match.team_a.name if match.team_a else "Team A",
        team_b_id=match.team_b_id,
        team_b_name=match.team_b.name if match.team_b else "Team B",
        match_date=match.match_date,
        match_time=match.match_time,
        venue=match.venue,
        team_a_score=match.team_a_score,
        team_b_score=match.team_b_score,
        winner_team_id=match.winner_team_id,
        winner_team_name=(
            match.winner_team.name
            if match.winner_team
            else ("Draw" if match.is_draw else None)
        ),
        loser_team_name=loser_name,
        is_draw=match.is_draw,
        status=match.status,
        notes=match.notes,
        created_at=match.created_at,
    )


def check_schedule_conflict(
    db: Session,
    team_ids: list[int],
    match_date: date,
    match_time: time,
    exclude_match_id: Optional[int] = None,
) -> None:
    """
    Prevent scheduling a team in overlapping matches on the same date (within 2 hours).
    """
    query = db.query(Match).filter(
        Match.match_date == match_date,
        Match.status.in_(["Scheduled", "Ongoing"]),
        (Match.team_a_id.in_(team_ids)) | (Match.team_b_id.in_(team_ids)),
    )
    if exclude_match_id is not None:
        query = query.filter(Match.id != exclude_match_id)

    new_dt = datetime.combine(match_date, match_time)
    for existing in query.all():
        existing_dt = datetime.combine(existing.match_date, existing.match_time)
        diff_minutes = abs((new_dt - existing_dt).total_seconds()) / 60.0
        if diff_minutes < 120:
            conflict_team = (
                existing.team_a.name
                if existing.team_a_id in team_ids
                else existing.team_b.name
            )
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Schedule conflict: '{conflict_team}' already has a match on {match_date} at {existing.match_time.strftime('%H:%M')} (within 2 hours).",
            )


def recalculate_tournament_standings(db: Session, tournament_id: int) -> None:
    """
    Recompute tournament_points deterministically from all completed matches
    using the tournament's configurable win/draw/loss point rules.
    """
    tournament = db.query(Tournament).filter(Tournament.id == tournament_id).first()
    if not tournament:
        return

    registered = (
        db.query(TournamentTeam)
        .filter(
            TournamentTeam.tournament_id == tournament_id,
            TournamentTeam.status == "Registered",
        )
        .all()
    )

    stats: dict[int, dict[str, int]] = {}
    for entry in registered:
        stats[entry.team_id] = {
            "matches_played": 0,
            "wins": 0,
            "losses": 0,
            "draws": 0,
            "points": 0,
            "score_for": 0,
            "score_against": 0,
        }

    completed_matches = (
        db.query(Match)
        .filter(Match.tournament_id == tournament_id, Match.status == "Completed")
        .all()
    )

    for m in completed_matches:
        for tid in (m.team_a_id, m.team_b_id):
            if tid not in stats:
                stats[tid] = {
                    "matches_played": 0,
                    "wins": 0,
                    "losses": 0,
                    "draws": 0,
                    "points": 0,
                    "score_for": 0,
                    "score_against": 0,
                }

        a_score = m.team_a_score or 0
        b_score = m.team_b_score or 0

        stats[m.team_a_id]["matches_played"] += 1
        stats[m.team_b_id]["matches_played"] += 1
        stats[m.team_a_id]["score_for"] += a_score
        stats[m.team_a_id]["score_against"] += b_score
        stats[m.team_b_id]["score_for"] += b_score
        stats[m.team_b_id]["score_against"] += a_score

        if m.is_draw or a_score == b_score:
            stats[m.team_a_id]["draws"] += 1
            stats[m.team_b_id]["draws"] += 1
            stats[m.team_a_id]["points"] += tournament.draw_points
            stats[m.team_b_id]["points"] += tournament.draw_points
        elif a_score > b_score:
            stats[m.team_a_id]["wins"] += 1
            stats[m.team_a_id]["points"] += tournament.win_points
            stats[m.team_b_id]["losses"] += 1
            stats[m.team_b_id]["points"] += tournament.loss_points
        else:
            stats[m.team_b_id]["wins"] += 1
            stats[m.team_b_id]["points"] += tournament.win_points
            stats[m.team_a_id]["losses"] += 1
            stats[m.team_a_id]["points"] += tournament.loss_points

    existing_rows = {
        row.team_id: row
        for row in db.query(TournamentPoints)
        .filter(TournamentPoints.tournament_id == tournament_id)
        .all()
    }

    for team_id, row_stats in stats.items():
        tp = existing_rows.get(team_id)
        if not tp:
            tp = TournamentPoints(tournament_id=tournament_id, team_id=team_id)
            db.add(tp)
        tp.matches_played = row_stats["matches_played"]
        tp.wins = row_stats["wins"]
        tp.losses = row_stats["losses"]
        tp.draws = row_stats["draws"]
        tp.points = row_stats["points"]
        tp.score_for = row_stats["score_for"]
        tp.score_against = row_stats["score_against"]

    db.flush()
