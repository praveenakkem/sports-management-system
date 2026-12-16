from datetime import date, datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class TeamBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    sport_id: int
    captain_id: Optional[int] = None
    max_capacity: Optional[int] = Field(default=None, ge=1, le=100)
    description: Optional[str] = Field(default=None, max_length=2000)
    status: Literal["Active", "Inactive"] = "Active"


class TeamCreate(TeamBase):
    created_date: Optional[date] = None


class TeamUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    captain_id: Optional[int] = None
    max_capacity: Optional[int] = Field(default=None, ge=1, le=100)
    description: Optional[str] = Field(default=None, max_length=2000)
    status: Optional[Literal["Active", "Inactive"]] = None


class TeamMemberAdd(BaseModel):
    player_id: int
    role_in_team: str = Field(default="Player", min_length=2, max_length=60)


class TeamCaptainAssign(BaseModel):
    player_id: int


class TeamMemberOut(BaseModel):
    id: int
    player_id: int
    full_name: str
    email: str
    phone_number: str
    city: str
    role_in_team: str
    is_captain: bool = False
    joined_at: datetime


class TeamOut(BaseModel):
    id: int
    name: str
    sport_id: int
    sport_name: str
    captain_id: Optional[int] = None
    captain_name: Optional[str] = None
    max_capacity: int
    current_player_count: int
    available_slots: int
    completion_status: str
    capacity_display: str
    description: Optional[str] = None
    created_date: date
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class TeamDetailOut(TeamOut):
    members: List[TeamMemberOut] = []


class TeamJoinRequestCreate(BaseModel):
    team_id: int
    message: Optional[str] = Field(default=None, max_length=500)


class TeamJoinRequestDecision(BaseModel):
    rejection_reason: Optional[str] = Field(default=None, max_length=255)


class TeamJoinRequestOut(BaseModel):
    id: int
    team_id: int
    team_name: str
    sport_id: int
    sport_name: str
    team_capacity_display: str
    team_available_slots: int
    player_id: int
    player_name: str
    player_email: str
    player_city: str
    message: Optional[str] = None
    status: Literal["Pending", "Approved", "Rejected"]
    rejection_reason: Optional[str] = None
    reviewed_by: Optional[int] = None
    reviewed_at: Optional[datetime] = None
    created_at: datetime

    model_config = {"from_attributes": True}
