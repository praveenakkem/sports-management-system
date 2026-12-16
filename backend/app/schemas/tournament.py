from datetime import date, datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, Field, model_validator


TournamentStatus = Literal["Upcoming", "Registration Open", "Ongoing", "Completed", "Cancelled"]


class TournamentBase(BaseModel):
    name: str = Field(..., min_length=3, max_length=150)
    sport_id: int
    start_date: date
    end_date: date
    venue: str = Field(..., min_length=2, max_length=200)
    description: Optional[str] = Field(default=None, max_length=2000)
    max_teams: int = Field(default=8, ge=2, le=128)
    registration_deadline: date
    status: TournamentStatus = "Upcoming"
    win_points: int = Field(default=3, ge=0, le=20)
    draw_points: int = Field(default=1, ge=0, le=20)
    loss_points: int = Field(default=0, ge=0, le=20)

    @model_validator(mode="after")
    def validate_dates(self):
        if self.end_date < self.start_date:
            raise ValueError("end_date must be on or after start_date.")
        if self.registration_deadline > self.end_date:
            raise ValueError("registration_deadline cannot be after end_date.")
        return self


class TournamentCreate(TournamentBase):
    pass


class TournamentUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=3, max_length=150)
    sport_id: Optional[int] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    venue: Optional[str] = Field(default=None, min_length=2, max_length=200)
    description: Optional[str] = Field(default=None, max_length=2000)
    max_teams: Optional[int] = Field(default=None, ge=2, le=128)
    registration_deadline: Optional[date] = None
    status: Optional[TournamentStatus] = None
    win_points: Optional[int] = Field(default=None, ge=0, le=20)
    draw_points: Optional[int] = Field(default=None, ge=0, le=20)
    loss_points: Optional[int] = Field(default=None, ge=0, le=20)


class TournamentRegisterTeam(BaseModel):
    team_id: int


class ParticipatingTeamOut(BaseModel):
    team_id: int
    team_name: str
    captain_name: Optional[str] = None
    member_count: int
    max_capacity: int
    status: str
    registered_at: datetime


class TournamentOut(TournamentBase):
    id: int
    sport_name: str
    registered_teams_count: int = 0
    matches_count: int = 0
    completed_matches_count: int = 0
    progress_percentage: int = 0
    created_at: datetime

    model_config = {"from_attributes": True}


class TournamentDetailOut(TournamentOut):
    participating_teams: List[ParticipatingTeamOut] = []


class LeaderboardEntryOut(BaseModel):
    rank: int
    tournament_id: int
    tournament_name: str
    team_id: int
    team_name: str
    sport_name: str
    matches_played: int
    wins: int
    losses: int
    draws: int
    points: int
    score_for: int
    score_against: int
    score_diff: int
