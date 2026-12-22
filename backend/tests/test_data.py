import pandas as pd
import pytest

from app.data_loader import (
    CO2,
    FILES,
    GEN,
    REN,
    USE,
    clean,
    households,
    load_main_df,
    source,
)
from app.forecasts import compare, fit, periods
from app.ml_utils import evaluate_metrics
from app.routes.analytics import summary, timeline


def test_snapshot():
    df = load_main_df()
    assert len(df) == 600 and len(households()) == 650
    assert len(source()[1]["issues"]["renewable exceeds generation"]) == 269
    assert df[CO2].count() == 45
    assert df[REN].count() == 331
    assert summary(df)[USE] == pytest.approx(sum(x[USE] for x in timeline(df)))
    assert load_main_df("Unknown").empty
    assert len(households("U0001")) == 7


def test_no_cross_fill():
    raw = pd.read_csv(FILES["grid"]).iloc[:3].copy()
    raw.loc[0, "energy_generated_MWh"] = None
    clean_df, report = clean(pd.concat([raw, raw]), "grid")
    assert len(clean_df) == 2 and report["duplicates"] == 3


def test_validation(tmp_path, monkeypatch):
    monkeypatch.setattr("app.forecasts.CACHE", tmp_path)
    ts = periods(load_main_df(), USE, "Daily")
    res = compare(ts, 5, ["Mean", "Naive", "ARIMA"])
    assert res["best"]
    for r in res["results"]:
        assert len(r["future"]) == 5
        for row in r["validation"]:
            assert row["train_end"] < row["date"] < r["future"][0]["date"]
            assert row["actual"] == ts[row["date"]]
    assert evaluate_metrics([0, 10], [2, 11])["mape"] == 10
    assert evaluate_metrics([0], [2])["mape"] is None
    with pytest.raises(ValueError):
        evaluate_metrics([1, 2], [3])


@pytest.mark.parametrize("freq,unit", [("Weekly", "W-SUN"), ("Monthly", "ME")])
def test_calendar(freq, unit):
    with pytest.raises(ValueError):
        periods(load_main_df(), GEN, freq)
    dates = pd.date_range("2021-01-01", "2023-12-31")
    df = pd.DataFrame(
        {"date": dates, "station_id": "unit", GEN: 1, USE: 1, CO2: 1, REN: 1}
    )
    ts = periods(df, GEN, freq)
    _, result = fit("Naive", ts)
    assert result["future"][0]["date"] == str(
        pd.date_range(ts.index[-1], periods=2, freq=unit)[1].date()
    )
