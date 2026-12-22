"""Immutable CSV snapshots and row-level audit trails. Lines include the header."""

import hashlib
import os
from functools import lru_cache
from pathlib import Path

import numpy as np
import pandas as pd
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")
FILES = {
    "grid": Path(os.getenv("DATA_MAIN", ROOT / "datasets/indian_city_energy_may.csv")),
    "homes": Path(
        os.getenv("DATA_HOMES", ROOT / "datasets/Enhanced_User_Dataset_650.csv")
    ),
}
GEN = "energy_generated_mwh"
USE = "energy_consumed_mwh"
REN = "renewable_energy_mwh"
CO2 = "carbon_emissions_kgco2"
SHARE = "renewable_share_percent"


def clean(raw, kind):
    grid = kind == "grid"
    df = raw.copy()
    df.columns = [c.strip().lower() for c in raw.columns]
    df.rename(columns={"city_name": "city"}, inplace=True)
    df.index = pd.RangeIndex(2, len(df) + 2)
    audit = dict(
        rows=len(df),
        duplicates=int(df.duplicated().sum()),
        schema={k: str(v) for k, v in raw.dtypes.items()},
        issues={},
        missing=raw.isna().sum().to_dict(),
    )

    def flag(mask, reason):
        lines = df.index[mask].tolist()
        if lines:
            audit["issues"][reason] = lines

    key = ["station_id", "date"] if grid else ["bill_id"]
    date = "date" if grid else "billing_period_start"
    for k in (
        ["date", "last_maintenance_date", "next_scheduled_maintenance"]
        if grid
        else [date, "billing_period_end", "last_payment_date"]
    ):
        df[k] = pd.to_datetime(
            df[k],
            format="%d-%m-%Y" if "maintenance" in k else "%Y-%m-%d",
            errors="coerce",
        )
        flag(df[k].isna(), k + " missing or invalid")
    for k in ["city", "station_id"] if grid else ["user_id", "bill_id"]:
        df[k] = df[k].astype("string").str.strip().replace("", pd.NA)
    numbers = (
        [
            GEN,
            USE,
            REN,
            CO2,
            SHARE,
            "peak_load_mw",
            "transmission_loss_percent",
            "reliability_index",
            "downtime_hours",
            "load_factor",
        ]
        if grid
        else [k for k in df if k.endswith(("_kwh", "_inr", "_kgco2"))]
        + ["energy_efficiency_score", "household_size"]
    )
    for k in numbers:
        x = pd.to_numeric(df[k], errors="coerce")
        bound = (
            1
            if k in ["reliability_index", "load_factor"]
            else 100
            if k.endswith("_percent") or k == "energy_efficiency_score"
            else np.inf
        )
        bad = ~np.isfinite(x) | ~x.between(0, bound)
        flag(bad, k + " excluded")
        df[k] = x.mask(bad)
    if grid:
        flag(df[REN] > df[GEN], "renewable exceeds generation")
        flag(
            (df[REN] - df[GEN] * df[SHARE] / 100).abs() > 0.02,
            "reported share disagrees beyond rounding",
        )
        df[REN] = df[REN].where(df[REN] <= df[GEN])
        df[SHARE] = 100 * df[REN] / df[GEN].replace(0, np.nan)
    else:
        flag(
            (df.appliance_total_kwh - df.units_consumed_kwh).abs() > 1,
            "appliance difference above 1 kWh",
        )
    invalid = (
        df[
            key
            + (
                ["city", GEN, USE]
                if grid
                else ["user_id", date, "units_consumed_kwh", "total_bill_amount_inr"]
            )
        ]
        .isna()
        .any(axis=1)
    )
    flag(invalid, "quarantined required fields")
    df = df.loc[~invalid]
    duplicates = df.duplicated(key)
    flag(duplicates, "duplicate key excluded after first valid reading")
    df = df.loc[~duplicates].sort_values(date)
    if df.empty:
        raise ValueError("No usable " + kind + " records")
    audit.update(
        accepted=len(df),
        start=str(df[date].min().date()),
        end=str(df[date].max().date()),
        distribution=df["city" if grid else "user_id"].value_counts().to_dict(),
        stations=df.station_id.value_counts().to_dict() if grid else {},
        ranges={
            k: [float(df[k].min()), float(df[k].max())] if df[k].count() else None
            for k in numbers
        },
    )
    return df, audit


@lru_cache(maxsize=4)
def snapshot(kind, path, modified):
    df, report = clean(pd.read_csv(path), kind)
    report.update(file=path.name, sha256=hashlib.sha256(path.read_bytes()).hexdigest())
    return df, report


def source(kind="grid"):
    p = FILES[kind]
    return snapshot(kind, p, p.stat().st_mtime_ns)


def load_main_df(city=None, station=None, start=None, end=None):
    df = source()[0]
    if city and city.lower() not in ("all", "all cities"):
        df = df[df.city.str.casefold() == city.strip().casefold()]
    if station:
        df = df[df.station_id == station]
    if start:
        df = df[df.date >= pd.Timestamp(start)]
    if end:
        df = df[df.date <= pd.Timestamp(end)]
    return df.copy()


def households(user=None):
    df = source("homes")[0]
    return (df[df.user_id == user] if user else df).copy()


if __name__ == "__main__":
    import json

    print(json.dumps({k: source(k)[1] for k in FILES}, indent=2))
