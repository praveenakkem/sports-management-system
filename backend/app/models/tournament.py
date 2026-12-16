from sqlalchemy import Column, Date, DateTime, Enum, ForeignKey, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.orm import relationship

from app.database import Base


class Tournament(Base):
    __tablename__ = "tournaments"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(150), nullable=False)
    sport_id = Column(Integer, ForeignKey("sports.id", ondelete="RESTRICT"), nullable=False, index=True)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    venue = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    max_teams = Column(Integer, nullable=False, default=8)
    registration_deadline = Column(Date, nullable=False)
    status = Column(
        Enum("Upcoming", "Registration Open", "Ongoing", "Completed", "Cancelled", name="tournament_status_enum"),
        nullable=False,
        default="Upcoming",
        index=True,
    )
    win_points = Column(Integer, nullable=False, default=3)
    draw_points = Column(Integer, nullable=False, default=1)
    loss_points = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())

    sport = relationship("Sport", back_populates="tournaments")
    registered_teams = relationship("TournamentTeam", back_populates="tournament", cascade="all, delete-orphan")
    matches = relationship("Match", back_populates="tournament", cascade="all, delete-orphan")
    standings = relationship("TournamentPoints", back_populates="tournament", cascade="all, delete-orphan")


class TournamentTeam(Base):
    __tablename__ = "tournament_teams"
    __table_args__ = (UniqueConstraint("tournament_id", "team_id", name="uq_tournament_team"),)

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    tournament_id = Column(Integer, ForeignKey("tournaments.id", ondelete="CASCADE"), nullable=False, index=True)
    team_id = Column(Integer, ForeignKey("teams.id", ondelete="CASCADE"), nullable=False, index=True)
    status = Column(
        Enum("Registered", "Withdrawn", name="tournament_team_status_enum"),
        nullable=False,
        default="Registered",
    )
    registered_at = Column(DateTime, nullable=False, server_default=func.now())
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())

    tournament = relationship("Tournament", back_populates="registered_teams")
    team = relationship("Team", back_populates="tournament_entries")


class TournamentPoints(Base):
    __tablename__ = "tournament_points"
    __table_args__ = (UniqueConstraint("tournament_id", "team_id", name="uq_tp_tournament_team"),)

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    tournament_id = Column(Integer, ForeignKey("tournaments.id", ondelete="CASCADE"), nullable=False, index=True)
    team_id = Column(Integer, ForeignKey("teams.id", ondelete="CASCADE"), nullable=False, index=True)
    matches_played = Column(Integer, nullable=False, default=0)
    wins = Column(Integer, nullable=False, default=0)
    losses = Column(Integer, nullable=False, default=0)
    draws = Column(Integer, nullable=False, default=0)
    points = Column(Integer, nullable=False, default=0)
    score_for = Column(Integer, nullable=False, default=0)
    score_against = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())

    tournament = relationship("Tournament", back_populates="standings")
    team = relationship("Team")
