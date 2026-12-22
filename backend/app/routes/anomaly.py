from functools import lru_cache
from typing import Literal

import numpy as np
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from scipy.stats import zscore
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor

from app.auth import staff
from app.data_loader import USE, source
from app.db import database
from app.models import Alert, Anomaly
from app.routes.analytics import selection

router = APIRouter()
METHODS = ["Z-score", "Isolation Forest", "Local Outlier Factor", "Residual"]


@lru_cache(maxsize=2)
def detect(version):
    events = []
    for sid, part in source()[0].groupby("station_id"):
        x = part[USE]
        if len(x) < 10 or x.nunique() < 2:
            continue
        lag = x.shift().rolling(7)
        masks = [
            abs(zscore(x)) > 2.5,
            IsolationForest(
                n_estimators=64, random_state=42, contamination=0.05
            ).fit_predict(x.to_frame())
            < 0,
            LocalOutlierFactor(n_neighbors=min(10, len(x) - 1)).fit_predict(
                x.to_frame()
            )
            < 0,
            abs(x - lag.mean()) > 2.5 * lag.std(),
        ]
        for i in np.flatnonzero(np.any(masks, axis=0)):
            methods = [m for m, mask in zip(METHODS, masks) if np.asarray(mask)[i]]
            row = part.iloc[i]
            center, spread = (
                (lag.mean().iloc[i], lag.std().iloc[i])
                if "Residual" in methods
                else (x.mean(), x.std(ddof=0))
            )
            day = str(row.date.date())
            dev = float((x.iloc[i] - center) / center * 100) if center else None
            events.append(
                dict(
                    id=f"{version[:10]}-{sid}-{day}",
                    city=row.city,
                    station=sid,
                    date=day,
                    observed=float(x.iloc[i]),
                    expected=[
                        max(0, float(center - 2.5 * spread)),
                        float(center + 2.5 * spread),
                    ],
                    deviation=dev,
                    methods=methods,
                    severity="High"
                    if len(methods) >= 3
                    else "Medium"
                    if len(methods) == 2
                    else "Low",
                    explanation="Possible load increase or meter spike"
                    if x.iloc[i] > center
                    else "Possible load decrease or interruption",
                    investigation="Check interval readings, meter calibration and the station log. Cause unconfirmed.",
                )
            )
    return sorted(events, key=lambda r: (-len(r["methods"]), r["date"]))


def events_for(df, db):
    events = detect(source()[1]["sha256"])
    keys = set(zip(df.station_id, df.date.dt.strftime("%Y-%m-%d")))
    statuses = {a.id: a.status for a in db.query(Alert).all()}
    return [
        dict(e, status=statuses.get(e["id"], "Open"))
        for e in events
        if (e["station"], e["date"]) in keys
    ]


def seed_events(db):
    from datetime import date

    for e in detect(source()[1]["sha256"]):
        if not db.get(Anomaly, e["id"]):
            db.add(
                Anomaly(
                    id=e["id"],
                    station=e["station"],
                    day=date.fromisoformat(e["date"]),
                    details=e,
                )
            )
            db.flush()
            db.add(Alert(id=e["id"], status="Open"))
    db.commit()


@router.get("/anomalies")
def alerts(
    df=Depends(selection),
    db=Depends(database),
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=250),
):
    rows = events_for(df, db)
    return dict(
        total=len(rows),
        active=sum(e["status"] != "Resolved" for e in rows),
        counts={m: sum(m in e["methods"] for e in rows) for m in METHODS},
        timeline=[
            dict(date=d, count=sum(e["date"] == d for e in rows))
            for d in sorted(set(df.date.dt.strftime("%Y-%m-%d")))
        ],
        details=rows[offset : offset + limit],
    )


class Update(BaseModel):
    status: Literal["Open", "Acknowledged", "Investigating", "Resolved"]


@router.patch("/anomalies/{identifier}")
def update(identifier: str, body: Update, user=Depends(staff), db=Depends(database)):
    alert = db.get(Alert, identifier)
    if not alert:
        raise HTTPException(404, "Alert not imported")
    alert.status = body.status
    alert.actor = user.name
    db.commit()
    return dict(status=alert.status)
