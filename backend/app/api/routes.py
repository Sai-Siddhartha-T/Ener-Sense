from fastapi import APIRouter, Depends, Query

from app.data_loader import load_main_df, source
from app.routes.analytics import grouped, selection, series, summary, timeline

router = APIRouter()


@router.get("/data/summary")
def data_summary(df=Depends(selection)):
    return summary(df)


@router.get("/timeseries")
def timeseries(limit: int = Query(365, ge=1, le=5000), df=Depends(selection)):
    return series(timeline(df)[-limit:])


@router.get("/city_summary")
def city_summary(df=Depends(selection)):
    return grouped(df, "city")


@router.get("/cities")
def cities():
    df = load_main_df()
    return dict(
        cities=sorted(df.city.unique()),
        stations=df[["city", "station_id"]]
        .drop_duplicates()
        .sort_values("station_id")
        .to_dict("records"),
        start=str(df.date.min().date()),
        end=str(df.date.max().date()),
    )


@router.get("/quality")
def quality():
    return {kind: source(kind)[1] for kind in ["grid", "homes"]}
