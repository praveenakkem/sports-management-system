from typing import Optional
from sqlalchemy.orm import Session

from app.models.activity import ActivityLog


def log_activity(
    db: Session,
    action: str,
    entity_type: str,
    description: str,
    user_id: Optional[int] = None,
    entity_id: Optional[int] = None,
) -> ActivityLog:
    """Record an audit activity event in the current DB transaction."""
    entry = ActivityLog(
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        description=description[:500],
    )
    db.add(entry)
    return entry
