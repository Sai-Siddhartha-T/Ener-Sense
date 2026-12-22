"""Gemini selects a bounded tool. Only local tools can supply statements or numbers."""

import os
import re
from datetime import date

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.api.maintenance import directory
from app.auth import current, staff
from app.data_loader import GEN, SHARE, USE, load_main_df
from app.db import database
from app.forecasts import compare, periods
from app.routes.analytics import grouped, selection
from app.routes.anomaly import events_for

router = APIRouter()
TOOLS = {
    "overdue": "overdue|maintenance|service",
    "renewable": "renewable|green power",
    "forecast": "forecast|predict|next seven|next 7",
    "alerts": "anomal|alerts?|investigat",
    "home": "household|bill|expenditure|appliance",
    "change": "increas|decreas|change|why",
    "generation": "generat|supply",
    "demand": "consum|demand|electricity|usage",
}


class Question(BaseModel):
    question: str = Field(min_length=2, max_length=500)
    household: str | None = None


def choose(question, alternate=False):
    key = os.getenv("GEMINI_API_KEY")
    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").removeprefix("models/")
    if alternate:
        model = "gemini-flash-lite-latest"
    if key and re.fullmatch("[a-zA-Z0-9._-]+", model):
        try:
            response = httpx.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                headers={"x-goog-api-key": key},
                timeout=10,
                json={
                    "contents": [
                        {
                            "parts": [
                                {
                                    "text": "Select one energy data tool for the question. Use unknown for unsupported requests. Demand and generation rank cities. Change compares dates. Home is for bills. Question: "
                                    + question
                                }
                            ]
                        }
                    ],
                    "generationConfig": {
                        "responseMimeType": "text/x.enum",
                        "responseSchema": {
                            "type": "STRING",
                            "enum": [*TOOLS, "unknown"],
                        },
                    },
                },
            )
            if (
                getattr(response, "status_code", None) == 404
                and not alternate
                and model == "gemini-2.5-flash"
            ):
                return choose(question, True)
            response.raise_for_status()
            tool = response.json()["candidates"][0]["content"]["parts"][0][
                "text"
            ].strip()
            if tool in TOOLS or tool == "unknown":
                return tool, "Gemini routing"
        except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError):
            pass
    return next(
        (
            name
            for name, pattern in TOOLS.items()
            if re.search(pattern, question.lower())
        ),
        "unknown",
    ), "Local rules · Gemini unavailable"


def answer(tool, df, db):
    if tool == "overdue":
        names = [x["station"] for x in directory(db, df)["records"] if x["overdue"]]
        return f"{len(names)} station schedules are overdue as recorded. " + ", ".join(
            names
        )
    if tool == "alerts":
        rows = [e for e in events_for(df, db) if e["status"] != "Resolved"]
        return (
            f"{len(rows)} unresolved flags. Review by method agreement. "
            + " · ".join(
                f"{r['station']} {r['date']} ({r['severity']})" for r in rows[:5]
            )
        )
    if tool == "forecast":
        try:
            ts = periods(df, USE, "Daily")
        except ValueError as e:
            return str(e)
        result = compare(ts, 7, ["ARIMA"])["results"][0]
        if "unavailable" in result:
            return result["unavailable"]
        return "Exploratory ARIMA demand in MWh. " + " · ".join(
            f"{x['date']} {x['predicted']:.2f}" for x in result["future"]
        )
    if tool == "change":
        daily = df.groupby("date")[USE].sum()
        if len(daily) < 2:
            return "Select at least two dates."
        return f"Demand changed by {daily.iloc[-1] - daily.iloc[0]:+.2f} MWh from first to last day. Compare weather, outages and load logs. These readings cannot establish a cause."
    if tool in ("renewable", "generation", "demand"):
        k = {"renewable": SHARE, "generation": GEN, "demand": USE}[tool]
        values = sorted(
            (r for r in grouped(df, "city") if r[k] is not None), key=lambda x: -x[k]
        )
        if not values:
            return "No validated observations."
        return (
            (
                "Renewable share on valid rows (%)"
                if k == SHARE
                else tool.title() + " (MWh)"
            )
            + " from highest to lowest. "
            + " · ".join(f"{x['city']} {x[k]:.2f}" for x in values)
        )
    return "I can compare consumption, generation or renewable share, review schedules and flags, or forecast seven days of demand."


@router.get("/ai_summary")
def overview(df=Depends(selection), db=Depends(database), user=Depends(staff)):
    return {"ai_summary": answer("demand", df, db)}


@router.post("/ai_summary")
def ask(
    body: Question,
    user=Depends(current),
    db=Depends(database),
    city: str = "",
    station: str = "",
    start: date | None = None,
    end: date | None = None,
):
    tool, provider = choose(body.question)
    if tool == "home":
        from app.api.household import profile

        profile_data = profile(body.household, user, db)
        text = profile_data["advice"]
        source = "Household bills · " + profile_data["uid"]
    elif user.role == "Consumer":
        text = "Ask about household electricity expenditure or appliances."
        source = "Account access"
    else:
        df = selection(city, station, start, end)
        matches = [
            c
            for c in load_main_df().city.unique()
            if re.search(r"\b" + re.escape(c) + r"\b", body.question, re.I)
        ]
        if matches:
            df = df[df.city.isin(matches)]
            if df.empty:
                raise HTTPException(
                    404, "Requested cities are outside the selected filters"
                )
        text = answer(tool, df, db)
        source = f"{df.date.min().date()} – {df.date.max().date()} · {len(df)} station readings"
    return dict(provider=provider, tool=tool, insights=text, source=source)
