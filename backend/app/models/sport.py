from sqlalchemy import Column, DateTime, Enum, Integer, String, Text, func
from sqlalchemy.orm import relationship

from app.database import Base


class Sport(Base):
    __tablename__ = "sports"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(100), nullable=False, unique=True)
    description = Column(Text, nullable=True)
    category = Column(String(80), nullable=False, index=True)
    players_required_per_team = Column(Integer, nullable=False, default=1)
    max_players_allowed = Column(Integer, nullable=False, default=1)
    sport_type = Column(Enum("Individual", "Team", name="sport_type_enum"), nullable=False, default="Team")
    status = Column(Enum("Active", "Inactive", name="sport_status_enum"), nullable=False, default="Active")
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())

    players = relationship("Player", back_populates="preferred_sport")
    teams = relationship("Team", back_populates="sport")
    tournaments = relationship("Tournament", back_populates="sport")
    matches = relationship("Match", back_populates="sport")
