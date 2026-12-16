from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel

from app.schemas.match import MatchOut


class DashboardStatsOut(BaseModel):
    total_sports: int
    total_players: int
    total_teams: int
    total_tournaments: int
    upcoming_matches: int
    completed_matches: int
    pending_team_requests: int


class SportDistributionItem(BaseModel):
    sport_name: str
    players_count: int
    teams_count: int


class PlayerRegistrationTrendItem(BaseModel):
    month: str
    registrations: int


class TournamentStatsItem(BaseModel):
    tournament_id: int
    name: str
    sport_name: str
    status: str
    registered_teams: int
    max_teams: int
    completed_matches: int
    total_matches: int


class DashboardChartsOut(BaseModel):
    sports_distribution: List[SportDistributionItem]
    player_registrations: List[PlayerRegistrationTrendItem]
    tournament_statistics: List[TournamentStatsItem]
    upcoming_matches_list: List[MatchOut]


class ActivityLogOut(BaseModel):
    id: int
    user_id: Optional[int] = None
    user_name: Optional[str] = None
    action: str
    entity_type: str
    entity_id: Optional[int] = None
    description: str
    created_at: datetime


class SettingItemOut(BaseModel):
    setting_key: str
    setting_value: str
    description: Optional[str] = None


class SettingsUpdate(BaseModel):
    default_win_points: int
    default_draw_points: int
    default_loss_points: int
    allow_player_registration: bool
    max_pending_requests_per_player: int
