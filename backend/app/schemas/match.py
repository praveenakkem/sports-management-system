from datetime import date, datetime, time
from typing import Literal, Optional
from pydantic import BaseModel, Field, model_validator


MatchStatus = Literal["Scheduled", "Ongoing", "Completed", "Cancelled"]


class MatchCreate(BaseModel):
    tournament_id: Optional[int] = None
    sport_id: int
    team_a_id: int
    team_b_id: int
    match_date: date
    match_time: time
    venue: str = Field(..., min_length=2, max_length=200)
    notes: Optional[str] = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def validate_distinct_teams(self):
        if self.team_a_id == self.team_b_id:
            raise ValueError("Team A and Team B cannot be the same team.")
        return self


class MatchUpdate(BaseModel):
    tournament_id: Optional[int] = None
    match_date: Optional[date] = None
    match_time: Optional[time] = None
    venue: Optional[str] = Field(default=None, min_length=2, max_length=200)
    status: Optional[MatchStatus] = None
    notes: Optional[str] = Field(default=None, max_length=1000)


class MatchResultSubmit(BaseModel):
    team_a_score: int = Field(..., ge=0, le=10000)
    team_b_score: int = Field(..., ge=0, le=10000)
    notes: Optional[str] = Field(default=None, max_length=1000)


class MatchOut(BaseModel):
    id: int
    tournament_id: Optional[int] = None
    tournament_name: Optional[str] = None
    sport_id: int
    sport_name: str
    team_a_id: int
    team_a_name: str
    team_b_id: int
    team_b_name: str
    match_date: date
    match_time: time
    venue: str
    team_a_score: Optional[int] = None
    team_b_score: Optional[int] = None
    winner_team_id: Optional[int] = None
    winner_team_name: Optional[str] = None
    loser_team_name: Optional[str] = None
    is_draw: bool = False
    status: MatchStatus
    notes: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}
