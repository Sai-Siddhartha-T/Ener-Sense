from typing import Literal

import joblib
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.exc import IntegrityError

from app.db import database, m
from app.forecasts import MODELS, compare, periods
from app.routes.analytics import Frequency, selection

router = APIRouter()


@router.get("/forecast")
def get_forecast(
    model: Literal[
        "Compare", "ARIMA", "LSTM", "Prophet", "XGBoost", "Naive", "Mean"
    ] = "ARIMA",
    horizon: int = Query(7, ge=1, le=31),
    frequency: Frequency = "Daily",
    target: Literal[
        "energy_generated_mwh",
        "energy_consumed_mwh",
        "renewable_share_percent",
        "carbon_emissions_kgco2",
    ] = "energy_consumed_mwh",
    db=Depends(database),
    df=Depends(selection),
):
    try:
        ts = periods(df, target, frequency)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
    data = compare(ts, horizon, MODELS if model == "Compare" else [model])

    request = dict(
        stations=sorted(df.station_id.unique()),
        target=target,
        frequency=frequency,
        horizon=horizon,
    )
    key = joblib.hash((request, data))
    try:
        if not db.get(m.Forecast, key):
            db.add(m.Forecast(id=key, request=request, output=data))
            db.flush()
            for result in data["results"]:
                if "metrics" in result:
                    db.add(
                        m.Evaluation(
                            forecast=key,
                            model=result["model"],
                            metrics=result["metrics"],
                        )
                    )
            db.commit()
    except IntegrityError:
        # Concurrent requests can produce the same content-addressed result.
        db.rollback()
        if not db.get(m.Forecast, key):
            raise
    return data
