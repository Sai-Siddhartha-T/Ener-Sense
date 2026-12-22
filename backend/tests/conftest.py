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
from app.auth import attempts, create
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
            db.add(m.User(name=name, role=role, household="U0001" if name=="home" else None, password=None, google_sub="test-"+name))
        db.commit()
    yield
    engine.dispose()


@pytest.fixture
def client():
    attempts.clear()
    with TestClient(app) as c:
        import app.auth as auth
        auth.google_profile=lambda token: ("test-admin", "admin")
        assert c.post("/api/auth/google", json={"credential":"x"*40}).is_success
        yield c
