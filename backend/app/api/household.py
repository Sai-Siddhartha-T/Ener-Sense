from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.auth import allow, staff
from app.data_loader import GEN, REN, USE
from app.db import database
from app.models import Household
from app.routes.analytics import selection

router = APIRouter()
access = allow("Consumer")
APPLIANCES = [
    "refrigerator",
    "ac",
    "washingmachine",
    "oven",
    "chimney",
    "tv",
    "fan",
    "lights",
]


def authorized(user, uid):
    if user.role == "Consumer":
        if uid and uid != user.household:
            raise HTTPException(403, "Outside your household")
        return user.household
    if user.role != "Administrator":
        raise HTTPException(403, "Household permission required")
    return uid


@router.get("/households")
def profile(uid: str | None = None, user=Depends(access), db=Depends(database)):
    uid = authorized(user, uid)
    ids = (
        [user.household]
        if user.role == "Consumer"
        else [k for (k,) in db.query(Household.id).order_by(Household.id)]
    )
    if not ids:
        raise HTTPException(404, "No profiles imported")
    home = db.get(Household, uid or ids[0])
    if not home:
        raise HTTPException(404, "Profile unavailable")
    bills = home.bills
    last = bills[-1]
    appliances = [
        dict(name=k.upper(), kwh=last[k + "_kwh"])
        for k in APPLIANCES
        if last[k + "_kwh"] is not None
    ]
    largest = max(appliances, key=lambda r: r["kwh"], default=None)
    advice = "No appliance breakdown available."
    rate = last["rate_per_kwh_inr"]
    if largest and rate:
        advice = f"Review {largest['name']}, the largest listed appliance at {largest['kwh']:.1f} kWh. A 10% reduction at the recorded tariff would save about INR {largest['kwh'] * 0.1 * rate:.2f} before fixed charges."
    return dict(
        ids=ids,
        uid=home.id,
        appliances=appliances,
        advice=advice,
        next_kwh=sum(x["units_consumed_kwh"] for x in bills[-3:]) / min(len(bills), 3),
        bills=[
            {
                **r,
                "date": r["billing_period_start"][:10],
                "ev_inr": r["ev_charging_kwh"] * r["rate_per_kwh_inr"]
                if r["ev_charging_kwh"] is not None and r["rate_per_kwh_inr"]
                else None,
            }
            for r in bills
        ],
    )


class Scenario(BaseModel):
    demand: float = Field(0, ge=-100, le=200)
    renewables: float = Field(0, ge=0, le=200)
    outage: str = ""
    loss_reduction: float = Field(0, ge=0, le=100)
    solar: float = Field(0, ge=0, le=100)
    efficiency: float = Field(0, ge=0, le=100)
    household_share: float = Field(0, ge=0, le=100)
    cost: float = Field(ge=0, le=1e6)
    factor: float = Field(ge=0, le=5000)


@router.post("/simulate", dependencies=[Depends(staff)])
def simulate(body: Scenario, df=Depends(selection)):
    if body.outage and body.outage not in df.station_id.values:
        raise HTTPException(422, "Station outside selection")
    if df.transmission_loss_percent.isna().any():
        raise HTTPException(422, "Missing loss rates")
    if body.renewables and not df[REN].count():
        raise HTTPException(422, "No valid renewable measurements")

    def metrics(s):
        d = df[df.station_id != s.outage]
        demand = (
            df[USE].sum()
            * (1 + s.demand / 100)
            * (1 - s.household_share * s.efficiency / 10000)
        )
        loss = d.transmission_loss_percent / 100 * (1 - s.loss_reduction / 100)
        supply = (d[GEN] * (1 - loss)).sum()
        extra = (
            d[REN] * (1 - loss)
        ).sum() * s.renewables / 100 + demand * s.solar / 100
        net = max(0, demand - extra)
        return dict(
            demand_mwh=float(demand),
            supply_mwh=float(supply + extra),
            balance_mwh=float(supply + extra - demand),
            cost_inr=float(net * body.cost),
            emissions_kg=float(net * body.factor),
        )

    before = metrics(Scenario(cost=body.cost, factor=body.factor))
    after = metrics(body)
    return dict(
        before=before,
        after=after,
        delta={k: after[k] - v for k, v in before.items()},
        valid=int(df[REN].count()),
        rows=len(df),
    )
