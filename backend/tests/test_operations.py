from io import BytesIO

import pytest
from openpyxl import load_workbook


def test_work(client):
    body = dict(station="DE_S1", due="2023-06-12", note="Test")
    r = client.post("/api/maintenance", json=body)
    assert r.is_success
    path = "/api/maintenance/" + str(r.json()["id"])
    body["completed"] = "2023-06-13"
    assert client.put(path, json=body).json()["completed"] == body["completed"]
    assert (
        client.get("/api/maintenance?station=DE_S1").json()["records"][0]["last"]
        == body["completed"]
    )
    assert client.delete(path).is_success
    assert client.delete(path).status_code == 404


def test_detection(client):
    res = client.get("/api/anomalies?limit=1").json()
    assert len(res["counts"]) == 4 and res["total"] > 1
    alert = res["details"][0]
    assert client.patch(
        "/api/anomalies/" + alert["id"], json={"status": "Acknowledged"}
    ).is_success
    assert client.get("/api/anomalies").json()["details"][0]["status"] == "Acknowledged"


@pytest.mark.parametrize(
    "kind", ["cities", "stations", "sustainability", "daily", "anomalies", "forecast"]
)
def test_download(client, kind):
    url = "/api/reports/" + kind
    filters = "?city=Delhi&end=2023-05-18"
    for ext in ["pdf", "xlsx", "csv"]:
        r = client.get(url + "." + ext + filters)
        assert r.status_code == 200
        if ext == "pdf":
            assert r.content.startswith(b"%PDF")
        if ext == "xlsx":
            assert load_workbook(BytesIO(r.content)).active.max_row >= 2
        if ext == "csv":
            assert len(r.content.splitlines()) >= 2


def test_carbon(client):
    data = client.get("/api/sustainability?factor=1").json()
    assert data["avoided_kg"] == data["summary"]["renewable_energy_mwh"]
