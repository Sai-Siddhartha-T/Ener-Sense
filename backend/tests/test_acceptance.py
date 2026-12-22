import pytest
from app.db import Session, m
from app.auth import create
from app.models import User


@pytest.mark.parametrize(
    "name,role,can_edit",
    [
        ("planner", "Energy Analyst", False),
        ("tech", "Maintenance Engineer", True),
        ("operator", "Station Operator", True),
    ],
)
def test_permissions(client, name, role, can_edit):
    body = dict(name=name, password="local-account-test")
    with Session() as db:
        db.add(User(name=name,role=role,password=None,household=None,google_sub="test-"+name))
        db.commit()
    import app.auth as auth
    auth.google_profile=lambda token: ("test-"+name, name+"@example.com")
    assert client.post("/api/auth/google", json={"credential":"x"*40}).status_code == 200
    assert client.get("/api/households").status_code == 403
    assert client.get("/api/maintenance").is_success
    response = client.post(
        "/api/maintenance",
        json=dict(station="DE_S1", due="2024-01-01", note="Inspection"),
    )
    if can_edit:
        assert response.is_success
        assert client.delete(
            "/api/maintenance/" + str(response.json()["id"])
        ).is_success
    else:
        assert response.status_code == 403


def test_independent_models_and_persistence(client):
    url = "/api/forecast?model=Compare&horizon=7"
    response = client.get(url).json()
    assert len(response["results"]) == 6
    assert all("metrics" in row for row in response["results"]), response
    assert client.get(url).json() == response
    assert (
        response["best"]
        == min(response["results"], key=lambda r: r["metrics"]["mae"])["model"]
    )
    with Session() as db:
        assert db.query(m.Evaluation).count() >= 6
        assert db.query(m.Reading).count() == 600
        assert db.query(m.Household).count() == 93
        assert db.query(m.Station).count() == 20


def test_bad_selection(client):
    assert client.get("/api/analytics?city=NoCity").status_code == 404
    assert (
        client.get("/api/analytics?start=2023-05-23&end=2023-05-01").status_code == 422
    )
    assert client.get("/api/forecast?target=carbon_emissions_kgco2").status_code == 422
    assert client.get("/api/forecast?horizon=0").status_code == 422
