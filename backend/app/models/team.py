from sqlalchemy import (
    Boolean,
    Computed,
    Column,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import relationship

from app.database import Base


class Team(Base):
    __tablename__ = "teams"
    __table_args__ = (UniqueConstraint("name", "sport_id", name="uq_teams_name_sport"),)

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(120), nullable=False)
    sport_id = Column(Integer, ForeignKey("sports.id", ondelete="RESTRICT"), nullable=False, index=True)
    captain_id = Column(Integer, ForeignKey("players.id", ondelete="SET NULL"), nullable=True)
    max_capacity = Column(Integer, nullable=False)
    description = Column(Text, nullable=True)
    created_date = Column(Date, nullable=False)
    status = Column(Enum("Active", "Inactive", name="team_status_enum"), nullable=False, default="Active", index=True)
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())

    sport = relationship("Sport", back_populates="teams")
    captain = relationship("Player", foreign_keys=[captain_id])
    members = relationship("TeamMember", back_populates="team", cascade="all, delete-orphan")
    join_requests = relationship("TeamJoinRequest", back_populates="team", cascade="all, delete-orphan")
    tournament_entries = relationship("TournamentTeam", back_populates="team", cascade="all, delete-orphan")


class TeamMember(Base):
    __tablename__ = "team_members"
    __table_args__ = (
        UniqueConstraint("team_id", "player_id", name="uq_team_member"),
        UniqueConstraint("active_sport_lock", name="uq_active_player_sport"),
    )

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    team_id = Column(Integer, ForeignKey("teams.id", ondelete="CASCADE"), nullable=False, index=True)
    player_id = Column(Integer, ForeignKey("players.id", ondelete="CASCADE"), nullable=False, index=True)
    sport_id = Column(Integer, ForeignKey("sports.id", ondelete="RESTRICT"), nullable=False)
    role_in_team = Column(String(60), nullable=False, default="Player")
    is_active = Column(Boolean, nullable=False, default=True)
    active_sport_lock = Column(
        String(64),
        Computed("IF(is_active = 1, CONCAT(player_id, ':', sport_id), NULL)", persisted=True),
        nullable=True,
    )
    joined_at = Column(DateTime, nullable=False, server_default=func.now())
    left_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())

    team = relationship("Team", back_populates="members")
    player = relationship("Player", back_populates="team_memberships")
    sport = relationship("Sport")


class TeamJoinRequest(Base):
    __tablename__ = "team_join_requests"
    __table_args__ = (UniqueConstraint("pending_lock", name="uq_pending_team_player"),)

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    team_id = Column(Integer, ForeignKey("teams.id", ondelete="CASCADE"), nullable=False, index=True)
    player_id = Column(Integer, ForeignKey("players.id", ondelete="CASCADE"), nullable=False, index=True)
    message = Column(Text, nullable=True)
    status = Column(
        Enum("Pending", "Approved", "Rejected", name="join_request_status_enum"),
        nullable=False,
        default="Pending",
        index=True,
    )
    pending_lock = Column(
        String(64),
        Computed("IF(status = 'Pending', CONCAT(team_id, ':', player_id), NULL)", persisted=True),
        nullable=True,
    )
    reviewed_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    reviewed_at = Column(DateTime, nullable=True)
    rejection_reason = Column(String(255), nullable=True)
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())

    team = relationship("Team", back_populates="join_requests")
    player = relationship("Player", back_populates="join_requests")
    reviewer = relationship("User", foreign_keys=[reviewed_by])
