from app.api import ai_summary


def test_home(client):
    home = client.get("/api/households?uid=U0001").json()
    assert home["appliances"] and home["next_kwh"] > 0
    assert len(home["ids"]) == 93
    from app import auth
    auth.google_profile=lambda token: ("test-home", "home")
    client.post("/api/auth/google", json={"credential":"x"*40})
    assert client.get("/api/households").json()["ids"] == ["U0001"]
    assert client.get("/api/households?uid=U0002").status_code == 403
    assert client.get("/api/reports/cities.csv").status_code == 403


def test_scenario(client):
    r = client.post(
        "/api/simulate",
        json={"cost": 10, "factor": 5, "demand": 20, "loss_reduction": 50},
    ).json()
    assert r["after"]["demand_mwh"] == r["before"]["demand_mwh"] * 1.2
    assert r["delta"]["supply_mwh"] > 0
    r = client.post(
        "/api/simulate?station=DE_S1", json={"cost": 10, "factor": 5, "outage": "DE_S1"}
    ).json()
    assert r["after"]["supply_mwh"] == 0


def test_ai(client, monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    def ask(text):
        return client.post("/api/ai_summary", json={"question": text}).json()

    assert "Local" in ask("Which city consumed most?")["provider"]
    assert "MWh" in ask("Forecast demand")["insights"]
    assert "INR" in ask("Reduce my bill")["insights"]
    monkeypatch.setenv("GEMINI_API_KEY", "test")

    class Response:
        def raise_for_status(self):
            pass

        def json(self):
            return {"candidates": [{"content": {"parts": [{"text": "renewable"}]}}]}

    monkeypatch.setattr(ai_summary.httpx, "post", lambda *a, **kw: Response())
    assert "Renewable share" in ask("Compare renewables")["insights"]


def test_google_oauth_setup_and_verified_link(client, monkeypatch):
    from app import auth
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "test-client")
    monkeypatch.setattr(auth, "google_profile", lambda token: ("test-admin", "admin"))
    response=client.post("/api/auth/google", json={"credential":"x"*40})
    assert response.status_code == 200
    assert response.json()["role"] == "Administrator"
    assert client.get("/api/me").status_code == 200

