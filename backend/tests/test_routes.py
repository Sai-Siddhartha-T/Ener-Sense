from app.main import app


def test_routes(client):
    paths = [r.path for r in app.routes if "GET" in getattr(r, "methods", [])]
    assert paths.count("/api/forecast") == 1
    response = client.get("/api/maintenance?city=Delhi")
    assert len(response.json()["records"]) == 2
    assert client.post("/api/maintenance_ai").json()["insights"]
    assert len(client.get("/api/timeseries").json()["dates"]) == 30
    assert (
        client.get("/api/analytics").json()["summary"]
        == client.get("/api/data/summary").json()
    )
    assert client.get("/api/forecast").json()["results"][0]["metrics"]["mae"] > 0
    assert client.get("/api/forecast?frequency=Monthly").status_code == 422


def test_auth(client):
    assert client.get("/api/me").json()["role"] == "Administrator"
    client.post("/api/logout")
    assert client.get("/api/analytics").status_code == 401
    assert (
        client.post(
            "/api/login", json={"name": "home", "password": "wrong-password"}
        ).status_code
        == 401
    )
    assert client.post(
        "/api/login", json={"name": "home", "password": "test-only-pass"}
    ).is_success
    assert client.get("/api/analytics").status_code == 403
    assert (
        client.post(
            "/api/logout", headers={"Origin": "https://example.com"}
        ).status_code
        == 403
    )
