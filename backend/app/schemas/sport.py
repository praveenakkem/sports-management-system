from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field, model_validator


class SportBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    description: Optional[str] = Field(default=None, max_length=2000)
    category: str = Field(..., min_length=2, max_length=80)
    players_required_per_team: int = Field(..., ge=1, le=50)
    max_players_allowed: int = Field(..., ge=1, le=100)
    sport_type: Literal["Individual", "Team"] = "Team"
    status: Literal["Active", "Inactive"] = "Active"

    @model_validator(mode="after")
    def validate_player_limits(self):
        if self.max_players_allowed < self.players_required_per_team:
            raise ValueError("max_players_allowed must be greater than or equal to players_required_per_team.")
        return self


class SportCreate(SportBase):
    pass


class SportUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    description: Optional[str] = Field(default=None, max_length=2000)
    category: Optional[str] = Field(default=None, min_length=2, max_length=80)
    players_required_per_team: Optional[int] = Field(default=None, ge=1, le=50)
    max_players_allowed: Optional[int] = Field(default=None, ge=1, le=100)
    sport_type: Optional[Literal["Individual", "Team"]] = None
    status: Optional[Literal["Active", "Inactive"]] = None


class SportOut(SportBase):
    id: int
    teams_count: int = 0
    players_count: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
