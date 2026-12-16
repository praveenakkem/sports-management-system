# SportsHub – Sports Management System

A full-stack, role-based Sports Management System built with **React (Vite + Tailwind CSS + Recharts + Axios)**, **Python FastAPI + SQLAlchemy ORM + Pydantic + JWT + bcrypt**, and **MySQL 8.0**.

---

## Architecture & Tech Stack

- **Frontend:** React 18, JavaScript, HTML5, CSS3, Tailwind CSS, React Router v6, Axios, Recharts, Lucide Icons
- **Backend:** Python 3.13+, FastAPI, SQLAlchemy 2.0 ORM, Pydantic v2, `python-jose` (JWT), `bcrypt`
- **Database:** MySQL 8.0 (`pymysql` driver), 12 normalized tables with foreign keys, unique constraints, generated-column business locks, indexes, and transactional updates

---

## Project Structure

```text
sports-management-system/
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
├── backend/
│   ├── app/
│   │   ├── core/
│   │   ├── models/
│   │   ├── routers/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── database.py
│   │   └── main.py
│   ├── tests/
│   ├── .env.example
│   └── requirements.txt
├── database/
│   ├── schema.sql
│   └── seed_data.sql
└── README.md
```

---

## 1. MySQL Database Setup

Ensure **MySQL Server 8.0+** is running locally, then import the schema and seed data:

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed_data.sql
```

This creates the `sportshub_db` database with 12 tables:
`users`, `sports`, `players`, `teams`, `team_members`, `team_join_requests`, `tournaments`, `tournament_teams`, `matches`, `tournament_points`, `activity_logs`, `system_settings`.

### Demo Login Credentials (from `seed_data.sql`)

| Role   | Email                 | Password     |
|--------|-----------------------|--------------|
| ADMIN  | `admin@sportshub.com` | `Admin@123`  |
| PLAYER | `player@sportshub.com`| `Player@123` |

---

## 2. Backend Setup (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
```

Create `.env` from `.env.example` and configure your MySQL password and JWT secret:

```bash
cp .env.example .env
```

Edit `backend/.env`:
```env
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=YOUR_MYSQL_PASSWORD
MYSQL_DATABASE=sportshub_db
JWT_SECRET_KEY=replace-with-a-secure-random-secret-key
```

Run the FastAPI server:

```bash
# Windows PowerShell (recommended):
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
# Or on macOS / Linux:
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Interactive API documentation is available at:
- Swagger UI: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/api/health`

Run backend automated tests:

```bash
pytest -v
```

---

## 3. Frontend Setup (React + Vite)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173` in your browser.

For production builds:

```bash
npm run build
```

---

## Core Business Rules Enforced

1. **Role-Based Access Control (RBAC):**
   - `ADMIN` manages sports, players, teams, team requests, tournaments, matches, results, and global settings.
   - `PLAYER` can register, log in, browse sports/teams/tournaments/matches/leaderboards, request to join teams, and manage their own profile & participation history.
   - Admin routes are protected on both the FastAPI backend (`require_admin`) and React frontend (`<ProtectedRoute adminOnly />`).
2. **Team Capacity & Same-Sport Exclusion:**
   - Teams enforce configurable `max_capacity` (e.g., `Cricket Warriors: 8/11 Players`) using row locking (`FOR UPDATE`) and refuse additions once full.
   - A player cannot belong to more than one active team for the same sport (enforced in both service logic and MySQL generated unique key `uq_active_player_sport`).
3. **Team Join Requests:**
   - Duplicate pending requests are prevented (`uq_pending_team_player`), and admin approval atomically checks capacity and sport exclusivity.
4. **Match Scheduling & Scoring:**
   - Self-matches (`team_a_id == team_b_id`) and same-team schedule overlaps (within 2 hours) are rejected.
   - Recording match results atomically determines winners/draws and recalculates `tournament_points` using each tournament's configurable win/draw/loss point rules.
