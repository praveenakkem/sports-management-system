from sqlalchemy import Column, Date, DateTime, Enum, ForeignKey, Integer, String, func
from sqlalchemy.orm import relationship

from app.database import Base


class Player(Base):
    __tablename__ = "players"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, unique=True)
    full_name = Column(String(150), nullable=False, index=True)
    email = Column(String(150), nullable=False, unique=True)
    phone_number = Column(String(30), nullable=False)
    age = Column(Integer, nullable=False)
    gender = Column(Enum("Male", "Female", "Other", name="player_gender_enum"), nullable=False)
    city = Column(String(100), nullable=False)
    preferred_sport_id = Column(Integer, ForeignKey("sports.id", ondelete="SET NULL"), nullable=True, index=True)
    profile_image = Column(String(500), nullable=True)
    registration_date = Column(Date, nullable=False)
    status = Column(
        Enum("Active", "Inactive", "Suspended", name="player_status_enum"),
        nullable=False,
        default="Active",
        index=True,
    )
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())

    user = relationship("User", back_populates="player_profile")
    preferred_sport = relationship("Sport", back_populates="players")
    team_memberships = relationship("TeamMember", back_populates="player", cascade="all, delete-orphan")
    join_requests = relationship("TeamJoinRequest", back_populates="player", cascade="all, delete-orphan")
