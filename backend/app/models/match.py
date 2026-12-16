from sqlalchemy import Boolean, Column, Date, DateTime, Enum, ForeignKey, Integer, String, Text, Time, func
from sqlalchemy.orm import relationship

from app.database import Base


class Match(Base):
    __tablename__ = "matches"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    tournament_id = Column(Integer, ForeignKey("tournaments.id", ondelete="CASCADE"), nullable=True, index=True)
    sport_id = Column(Integer, ForeignKey("sports.id", ondelete="RESTRICT"), nullable=False, index=True)
    team_a_id = Column(Integer, ForeignKey("teams.id", ondelete="RESTRICT"), nullable=False)
    team_b_id = Column(Integer, ForeignKey("teams.id", ondelete="RESTRICT"), nullable=False)
    match_date = Column(Date, nullable=False, index=True)
    match_time = Column(Time, nullable=False)
    venue = Column(String(200), nullable=False)
    team_a_score = Column(Integer, nullable=True)
    team_b_score = Column(Integer, nullable=True)
    winner_team_id = Column(Integer, ForeignKey("teams.id", ondelete="SET NULL"), nullable=True)
    is_draw = Column(Boolean, nullable=False, default=False)
    status = Column(
        Enum("Scheduled", "Ongoing", "Completed", "Cancelled", name="match_status_enum"),
        nullable=False,
        default="Scheduled",
        index=True,
    )
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())

    tournament = relationship("Tournament", back_populates="matches")
    sport = relationship("Sport", back_populates="matches")
    team_a = relationship("Team", foreign_keys=[team_a_id])
    team_b = relationship("Team", foreign_keys=[team_b_id])
    winner_team = relationship("Team", foreign_keys=[winner_team_id])
