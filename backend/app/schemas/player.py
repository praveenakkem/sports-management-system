from datetime import date, datetime
from typing import List, Literal, Optional
import re
from pydantic import BaseModel, EmailStr, Field, field_validator


class PlayerBase(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    phone_number: str = Field(..., min_length=7, max_length=30)
    age: int = Field(..., ge=8, le=100)
    gender: Literal["Male", "Female", "Other"]
    city: str = Field(..., min_length=2, max_length=100)
    preferred_sport_id: Optional[int] = None
    profile_image: Optional[str] = Field(default=None, max_length=500)
    status: Literal["Active", "Inactive", "Suspended"] = "Active"

    @field_validator("phone_number")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        cleaned = v.strip()
        if not re.match(r"^\+?[0-9\-\s()]{7,20}$", cleaned):
            raise ValueError("Invalid phone number format.")
        return cleaned


class PlayerCreate(PlayerBase):
    registration_date: Optional[date] = None
    create_user_account: bool = False
    password: Optional[str] = Field(default=None, min_length=6, max_length=128)


class PlayerUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    email: Optional[EmailStr] = None
    phone_number: Optional[str] = Field(default=None, min_length=7, max_length=30)
    age: Optional[int] = Field(default=None, ge=8, le=100)
    gender: Optional[Literal["Male", "Female", "Other"]] = None
    city: Optional[str] = Field(default=None, min_length=2, max_length=100)
    preferred_sport_id: Optional[int] = None
    profile_image: Optional[str] = Field(default=None, max_length=500)
    status: Optional[Literal["Active", "Inactive", "Suspended"]] = None

    @field_validator("phone_number")
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        if not re.match(r"^\+?[0-9\-\s()]{7,20}$", cleaned):
            raise ValueError("Invalid phone number format.")
        return cleaned


class PlayerParticipationItem(BaseModel):
    team_id: int
    team_name: str
    sport_name: str
    role_in_team: str
    is_active: bool
    joined_at: datetime


class PlayerMatchHistoryItem(BaseModel):
    match_id: int
    tournament_name: Optional[str] = None
    sport_name: str
    team_a_name: str
    team_b_name: str
    team_a_score: Optional[int] = None
    team_b_score: Optional[int] = None
    winner_name: Optional[str] = None
    match_date: date
    status: str


class PlayerOut(PlayerBase):
    id: int
    user_id: Optional[int] = None
    preferred_sport_name: Optional[str] = None
    registration_date: date
    active_teams_count: int = 0
    matches_played: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class PlayerDetailOut(PlayerOut):
    teams: List[PlayerParticipationItem] = []
    recent_matches: List[PlayerMatchHistoryItem] = []
