from datetime import date
from typing import Literal

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException

from app.data_loader import CO2, GEN, REN, SHARE, USE, load_main_df

router = APIRouter()
FREQ = {"Daily": "D", "Weekly": "W-SUN", "Monthly": "ME"}
Frequency = Literal["Daily", "Weekly", "Monthly"]


def selection(
    city: str = "",
    station: str = "",
    start: date | None = None,
    end: date | None = None,
):
    if start and end and start > end:
        raise HTTPException(422, "Start is after end")
    if any(d and not 1678 <= d.year <= 2261 for d in (start, end)):
        raise HTTPException(422, "Outside supported dates")
    df = load_main_df(city, station, start, end)
    if df.empty:
        raise HTTPException(404, "No readings in this selection")
    return df


def number(v):
    return None if pd.isna(v) else round(float(v), 6)


def ratio(a, b, factor=1):
    return number(factor * a / b) if b and not pd.isna(b) else None


def aggregate(d):
    gen = d[GEN].sum()
    used = d[USE].sum()
    valid = d[REN].notna()
    carbon = d[CO2].notna()
    base = d.loc[valid, GEN].sum(min_count=1)
    renewable = d[REN].sum(min_count=1)
    emissions = d[CO2].sum(min_count=1)
    return {
        GEN: number(gen),
        USE: number(used),
        REN: number(renewable),
        SHARE: ratio(renewable, base, 100),
        "nonrenewable_mwh": number(base - renewable),
        "renewable_rows": int(valid.sum()),
        "rows": len(d),
        CO2: number(emissions),
        "carbon_rows": int(carbon.sum()),
        "kg_per_mwh": ratio(emissions, d.loc[carbon, GEN].sum()),
        "peak_load_mw": number(d.peak_load_mw.max()),
        "reliability": number(d.reliability_index.mean()),
        "downtime_hours": number(d.downtime_hours.sum(min_count=1)),
        "loss_percent": number(d.transmission_loss_percent.mean()),
        "load_factor": number(d.load_factor.mean()),
        "consumed_percent": ratio(used, gen, 100),
    }


def grouped(df, key):
    return [{key: str(name), **aggregate(part)} for name, part in df.groupby(key)]


def timeline(df, frequency="Daily"):
    return [
        {"date": str(day.date()), **aggregate(part)}
        for day, part in df.groupby(pd.Grouper(key="date", freq=FREQ[frequency]))
        if len(part)
    ]


def series(rows):
    return {
        key: [r[k] for r in rows]
        for key, k in [
            ("dates", "date"),
            ("generated", GEN),
            ("consumed", USE),
            ("carbon_emissions", CO2),
        ]
    }


def summary(df):
    stats = aggregate(df)
    return {
        **stats,
        "total_generated_mwh": stats[GEN],
        "total_consumed_mwh": stats[USE],
        "operational": int(
            df.drop_duplicates("station_id", keep="last")
            .status.str.lower()
            .isin(["active", "operational", "running"])
            .sum()
        ),
    }


@router.get("/analytics")
def get_analytics(frequency: Frequency = "Daily", df=Depends(selection)):
    rows = timeline(df, frequency)
    stats = summary(df)
    return dict(
        summary=stats,
        cities=[dict(city_name=r["city"], **r) for r in grouped(df, "city")],
        stations=grouped(df, "station_id"),
        renewable_share=stats[SHARE],
        trend=series(rows),
        timeline=rows,
    )
