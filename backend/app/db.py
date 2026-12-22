import json
import os
from datetime import date

import pandas as pd
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app import models as m
from app.data_loader import CO2, REN, ROOT, households, load_main_df

load_dotenv(ROOT / ".runtime/database.env")
url = os.getenv("DATABASE_URL", "sqlite:///" + str(ROOT / "development.sqlite3"))
engine = create_engine(url, pool_pre_ping=True)
Session = sessionmaker(engine, expire_on_commit=False)
ROLES = (
    "Administrator",
    "Energy Analyst",
    "Station Operator",
    "Maintenance Engineer",
    "Consumer",
)


def database():
    with Session() as db:
        yield db


def records(df):
    return json.loads(df.to_json(orient="records", date_format="iso"))


def ingest(db):
    for role in ROLES:
        db.merge(m.Role(name=role))
    from sqlalchemy import text
    if engine.dialect.name == "postgresql":
        with engine.begin() as connection:
            connection.execute(text("ALTER TABLE users ALTER COLUMN password DROP NOT NULL"))
    for uid, part in households().groupby("user_id"):
        db.merge(m.Household(id=uid, bills=records(part)))
    grid = load_main_df()
    for name in grid.city.unique():
        db.merge(m.City(name=name))
    db.flush()
    for sid, part in grid.groupby("station_id"):
        last = part.iloc[-1]
        fresh = db.get(m.Station, sid) is None
        db.merge(m.Station(id=sid, city=last.city))
        db.flush()
        if fresh:
            for field, done in [
                ("last_maintenance_date", True),
                ("next_scheduled_maintenance", False),
            ]:
                if not pd.isna(last[field]):
                    day = last[field].date()
                    db.add(
                        m.Maintenance(
                            station=sid,
                            due=day,
                            completed=day if done else None,
                            note="Imported " + field.replace("_", " "),
                        )
                    )
    for row in records(grid):
        day = date.fromisoformat(row["date"][:10])
        key = dict(station=row["station_id"], day=day)
        db.merge(m.Reading(**key, values_json=row))
        db.merge(m.Sustainability(**key, renewable_mwh=row[REN], emissions_kg=row[CO2]))
    from app.routes.anomaly import seed_events

    seed_events(db)


if __name__ == "__main__":
    with Session() as db:
        ingest(db)
