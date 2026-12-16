from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, EmailStr, Field, field_validator
import re


class UserRegister(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    phone_number: Optional[str] = Field(default=None, max_length=30)
    age: Optional[int] = Field(default=20, ge=8, le=100)
    gender: Optional[Literal["Male", "Female", "Other"]] = "Male"
    city: Optional[str] = Field(default="Mumbai", max_length=100)
    preferred_sport_id: Optional[int] = None

    @field_validator("phone_number")
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v == "":
            return "+91-9000000000"
        cleaned = v.strip()
        if not re.match(r"^\+?[0-9\-\s()]{7,20}$", cleaned):
            raise ValueError("Invalid phone number format.")
        return cleaned


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class UserOut(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    role: Literal["ADMIN", "PLAYER"]
    is_active: bool
    created_at: datetime
    player_id: Optional[int] = None

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=6, max_length=128)
