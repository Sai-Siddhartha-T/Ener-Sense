from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.auth import operations
from app.db import database
from app.models import Maintenance, Station
from app.routes.analytics import aggregate, selection

router = APIRouter()


class WorkOrder(BaseModel):
    station: str = Field(min_length=1, max_length=40)
    due: date
    completed: date | None = None
    note: str = Field(min_length=1, max_length=300)


def order(item):
    return dict(
        id=item.id,
        station=item.station,
        due=item.due,
        completed=item.completed,
        note=item.note,
    )


def directory(db, df, status=""):
    today = date.today()
    items = (
        db.query(Maintenance)
        .filter(Maintenance.station.in_(df.station_id.unique().tolist()))
        .order_by(Maintenance.due)
        .all()
    )
    records = []
    for sid, group in df.groupby("station_id"):
        last = group.iloc[-1]
        if status and status.lower() != last.status.lower():
            continue
        history = [order(item) for item in items if item.station == sid]
        upcoming = min((x["due"] for x in history if not x["completed"]), default=None)
        previous = max(
            (x["completed"] for x in history if x["completed"]), default=None
        )
        stats = aggregate(group)
        days = (upcoming - today).days if upcoming else None
        reliability = stats["reliability"]
        health = (
            "Unknown"
            if reliability is None
            else "Review"
            if reliability < 0.8
            else "Stable"
        )
        records.append(
            dict(
                city=last.city,
                station=sid,
                status=last.status,
                operator=last.operator_name,
                last=previous,
                next=upcoming,
                days=days,
                overdue=days is not None and days < 0,
                history=history,
                health=health,
                **stats,
            )
        )
    return dict(
        records=records,
        summary=dict(
            total_records=len(records),
            overdue=sum(r["overdue"] for r in records),
            due_soon=sum(
                r["days"] is not None and 0 <= r["days"] <= 10 for r in records
            ),
            on_standby=sum(r["status"] == "Standby" for r in records),
        ),
    )


@router.get("/maintenance")
def listing(status: str = "", df=Depends(selection), db=Depends(database)):
    return directory(db, df, status)


@router.post("/maintenance_ai")
def insights(df=Depends(selection), db=Depends(database)):
    ids = [r["station"] for r in directory(db, df)["records"] if r["overdue"]]
    return dict(
        provider="Rules",
        insights=f"{len(ids)} stations past their recorded dates. Verify work logs before rescheduling. "
        + ", ".join(ids),
    )


def find(db, identifier):
    item = db.get(Maintenance, identifier)
    if not item:
        raise HTTPException(404, "Order not found")
    return item


@router.post("/maintenance", dependencies=[Depends(operations)])
def create(body: WorkOrder, db=Depends(database)):
    return save(body, None, db)


@router.put("/maintenance/{identifier}", dependencies=[Depends(operations)])
def save(body: WorkOrder, identifier: int, db=Depends(database)):
    if not db.get(Station, body.station):
        raise HTTPException(422, "Unknown station")
    if body.completed and body.completed > date.today():
        raise HTTPException(422, "Completion is in the future")
    item = find(db, identifier) if identifier is not None else Maintenance()
    for k, v in body.model_dump().items():
        setattr(item, k, v)
    db.add(item)
    db.commit()
    return order(item)


@router.delete("/maintenance/{identifier}", dependencies=[Depends(operations)])
def remove(identifier: int, db=Depends(database)):
    db.delete(find(db, identifier))
    db.commit()
    return dict(deleted=identifier)
