from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.routers import (
    auth,
    dashboard,
    matches,
    players,
    sports,
    team_requests,
    teams,
    tournaments,
)

app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="SportsHub - Full-Stack Sports Management System REST API",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(sports.router)
app.include_router(players.router)
app.include_router(teams.router)
app.include_router(team_requests.router)
app.include_router(tournaments.router)
app.include_router(matches.router)
app.include_router(dashboard.router)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {"status": "ok", "app": settings.APP_NAME}
