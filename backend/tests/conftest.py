import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

tmp = tempfile.TemporaryDirectory()
os.environ.update(
    DATABASE_URL="sqlite:///" + str(Path(tmp.name) / "test.db"),
    SECURE_COOKIE="0",
    MODEL_DIR=str(Path(tmp.name) / "models"),
)
from app.auth import Credentials, attempts, create
from app.db import Session, engine, ingest, m
from app.main import app


@pytest.fixture(scope="session", autouse=True)
def seeded():
    m.Base.metadata.create_all(engine)
    with Session() as db:
        ingest(db)
        for name, role in [
            ("admin", "Administrator"),
            ("home", "Consumer"),
            ("analyst", "Energy Analyst"),
        ]:
            create(
                db,
                Credentials(name=name, password="test-only-pass"),
                role,
                "U0001" if name == "home" else None,
            )
    yield
    engine.dispose()


@pytest.fixture
def client():
    attempts.clear()
    with TestClient(app) as c:
        assert c.post(
            "/api/login", json={"name": "admin", "password": "test-only-pass"}
        ).is_success
        yield c
