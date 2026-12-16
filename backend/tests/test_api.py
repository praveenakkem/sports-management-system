def _login(client, email, password):
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


def test_health_and_auth_rbac(client):
    assert client.get("/api/health").status_code == 200

    # Register player
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Jane Player",
            "email": "jane@sportshub.com",
            "password": "Password123",
            "phone_number": "+91-9988776655",
            "age": 22,
            "gender": "Female",
            "city": "Mumbai",
        },
    )
    assert reg.status_code == 201, reg.text
    player_token = reg.json()["access_token"]
    assert reg.json()["user"]["role"] == "PLAYER"
    assert reg.json()["user"]["player_id"] is not None

    # Player cannot create a sport (Admin-only)
    forbidden = client.post(
        "/api/sports",
        headers={"Authorization": f"Bearer {player_token}"},
        json={
            "name": "Hockey",
            "category": "Outdoor Team",
            "players_required_per_team": 11,
            "max_players_allowed": 16,
            "sport_type": "Team",
        },
    )
    assert forbidden.status_code == 403


def test_team_capacity_and_same_sport_rules(client):
    admin_token = _login(client, "admin@sportshub.com", "Admin@123")
    headers = {"Authorization": f"Bearer {admin_token}"}

    # Badminton has max 2 players
    sports = client.get("/api/sports", headers=headers).json()["items"]
    badminton_id = next(s["id"] for s in sports if s["name"] == "Badminton")

    # Create 2 teams for Badminton
    t1 = client.post(
        "/api/teams",
        headers=headers,
        json={"name": "Shuttle A", "sport_id": badminton_id, "max_capacity": 2},
    ).json()
    t2 = client.post(
        "/api/teams",
        headers=headers,
        json={"name": "Shuttle B", "sport_id": badminton_id, "max_capacity": 2},
    ).json()

    # Create 3 players
    player_ids = []
    for idx in range(1, 4):
        p = client.post(
            "/api/players",
            headers=headers,
            json={
                "full_name": f"Player {idx}",
                "email": f"p{idx}@test.com",
                "phone_number": f"+91-900000000{idx}",
                "age": 20 + idx,
                "gender": "Male",
                "city": "Delhi",
                "preferred_sport_id": badminton_id,
            },
        ).json()
        player_ids.append(p["id"])

    # Assign Player 1 & Player 2 to Shuttle A
    assert client.post(f"/api/teams/{t1['id']}/members", headers=headers, json={"player_id": player_ids[0]}).status_code == 201
    assert client.post(f"/api/teams/{t1['id']}/members", headers=headers, json={"player_id": player_ids[1]}).status_code == 201

    # Rule: Capacity exceeded (2/2)
    cap_err = client.post(f"/api/teams/{t1['id']}/members", headers=headers, json={"player_id": player_ids[2]})
    assert cap_err.status_code == 400
    assert "full capacity" in cap_err.json()["detail"].lower()

    # Rule: Same player cannot join another active team for the same sport
    dup_sport_err = client.post(f"/api/teams/{t2['id']}/members", headers=headers, json={"player_id": player_ids[0]})
    assert dup_sport_err.status_code == 409
    assert "already an active member" in dup_sport_err.json()["detail"].lower()


def test_join_requests_tournament_matches_and_leaderboard(client):
    admin_token = _login(client, "admin@sportshub.com", "Admin@123")
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # Player registers
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Kiran Rao",
            "email": "kiran@test.com",
            "password": "Password123",
            "phone_number": "+91-9123456780",
            "age": 24,
            "gender": "Male",
            "city": "Pune",
        },
    )
    player_headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    sports = client.get("/api/sports", headers=admin_headers).json()["items"]
    cricket_id = next(s["id"] for s in sports if s["name"] == "Cricket")

    team_a = client.post("/api/teams", headers=admin_headers, json={"name": "Warriors", "sport_id": cricket_id}).json()
    team_b = client.post("/api/teams", headers=admin_headers, json={"name": "Kings", "sport_id": cricket_id}).json()

    # Player submits join request
    req = client.post("/api/team-requests", headers=player_headers, json={"team_id": team_a["id"], "message": "Pick me"})
    assert req.status_code == 201
    req_id = req.json()["id"]

    # Duplicate pending request prevented
    dup_req = client.post("/api/team-requests", headers=player_headers, json={"team_id": team_a["id"]})
    assert dup_req.status_code == 409

    # Admin approves request
    approved = client.put(f"/api/team-requests/{req_id}/approve", headers=admin_headers)
    assert approved.status_code == 200
    assert approved.json()["status"] == "Approved"

    # Tournament & team registration
    tour = client.post(
        "/api/tournaments",
        headers=admin_headers,
        json={
            "name": "Summer Cup",
            "sport_id": cricket_id,
            "start_date": "2026-12-20",
            "end_date": "2026-12-30",
            "venue": "Central Ground",
            "max_teams": 4,
            "registration_deadline": "2026-12-19",
            "status": "Registration Open",
            "win_points": 3,
            "draw_points": 1,
            "loss_points": 0,
        },
    ).json()

    assert client.post(f"/api/tournaments/{tour['id']}/teams", headers=admin_headers, json={"team_id": team_a["id"]}).status_code == 201
    assert client.post(f"/api/tournaments/{tour['id']}/teams", headers=admin_headers, json={"team_id": team_b["id"]}).status_code == 201

    # Self-match prevented
    self_match = client.post(
        "/api/matches",
        headers=admin_headers,
        json={
            "tournament_id": tour["id"],
            "sport_id": cricket_id,
            "team_a_id": team_a["id"],
            "team_b_id": team_a["id"],
            "match_date": "2026-12-21",
            "match_time": "16:00:00",
            "venue": "Central Ground",
        },
    )
    assert self_match.status_code == 422

    # Valid match scheduled
    m1 = client.post(
        "/api/matches",
        headers=admin_headers,
        json={
            "tournament_id": tour["id"],
            "sport_id": cricket_id,
            "team_a_id": team_a["id"],
            "team_b_id": team_b["id"],
            "match_date": "2026-12-21",
            "match_time": "16:00:00",
            "venue": "Central Ground",
        },
    )
    assert m1.status_code == 201
    match_id = m1.json()["id"]

    # Conflicting schedule prevented (within 2 hours)
    conflict = client.post(
        "/api/matches",
        headers=admin_headers,
        json={
            "tournament_id": tour["id"],
            "sport_id": cricket_id,
            "team_a_id": team_a["id"],
            "team_b_id": team_b["id"],
            "match_date": "2026-12-21",
            "match_time": "17:00:00",
            "venue": "Central Ground",
        },
    )
    assert conflict.status_code == 409

    # Record match result & verify leaderboard
    res = client.post(
        f"/api/matches/{match_id}/result",
        headers=admin_headers,
        json={"team_a_score": 180, "team_b_score": 150},
    )
    assert res.status_code == 200
    assert res.json()["winner_team_id"] == team_a["id"]

    lb = client.get(f"/api/tournaments/{tour['id']}/leaderboard", headers=player_headers).json()
    assert len(lb) == 2
    assert lb[0]["team_name"] == "Warriors"
    assert lb[0]["points"] == 3
    assert lb[0]["wins"] == 1
    assert lb[1]["losses"] == 1

    # Dashboard dynamic stats
    stats = client.get("/api/dashboard/stats", headers=player_headers).json()
    assert stats["completed_matches"] == 1
    assert stats["total_teams"] == 2
