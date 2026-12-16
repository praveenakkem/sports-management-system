import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.security import hash_password
from app.database import Base, get_db
from app.main import app
from app.models.activity import SystemSetting
from app.models.sport import Sport
from app.models.user import User


@pytest.fixture(scope="function")
def db_session():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    # Temporarily remove MySQL-specific Computed expressions for SQLite schema creation in tests
    saved_computed = []
    for table in Base.metadata.tables.values():
        for col in table.columns:
            if col.computed is not None:
                saved_computed.append((col, col.computed))
                col.computed = None

    try:
        Base.metadata.create_all(bind=engine)
    finally:
        for col, comp in saved_computed:
            col.computed = comp

    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    db = TestingSessionLocal()

    # Seed baseline settings, admin user, and sample sports
    db.add_all(
        [
            SystemSetting(setting_key="default_win_points", setting_value="3"),
            SystemSetting(setting_key="default_draw_points", setting_value="1"),
            SystemSetting(setting_key="default_loss_points", setting_value="0"),
            SystemSetting(setting_key="allow_player_registration", setting_value="true"),
            SystemSetting(setting_key="max_pending_requests_per_player", setting_value="5"),
        ]
    )
    admin = User(
        full_name="Test Admin",
        email="admin@sportshub.com",
        password_hash=hash_password("Admin@123"),
        role="ADMIN",
        is_active=True,
    )
    db.add(admin)
    cricket = Sport(
        name="Cricket",
        description="11-a-side cricket",
        category="Outdoor Team",
        players_required_per_team=11,
        max_players_allowed=15,
        sport_type="Team",
        status="Active",
    )
    badminton = Sport(
        name="Badminton",
        description="Singles or doubles",
        category="Racket",
        players_required_per_team=2,
        max_players_allowed=2,
        sport_type="Individual",
        status="Active",
    )
    db.add_all([cricket, badminton])
    db.commit()

    try:
        yield db
    finally:
        db.close()


@pytest.fixture(scope="function")
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
