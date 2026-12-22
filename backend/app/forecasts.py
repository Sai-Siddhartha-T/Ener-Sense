"""Train only on prefixes. Cache fitted artifacts and their projections together."""

import logging
import os
from datetime import datetime, timezone
from pathlib import Path
from threading import Lock

import joblib
import numpy as np
import pandas as pd

from app.data_loader import CO2, GEN, ROOT, SHARE, USE
from app.ml_utils import evaluate_metrics
from app.routes.analytics import FREQ

MODELS = ("Naive", "Mean", "ARIMA", "Prophet", "XGBoost", "LSTM")
LOCK = Lock()
CACHE = Path(os.getenv("MODEL_DIR", ROOT / ".runtime/models"))
VERSION = 1


def periods(df, target, frequency):
    if target in (SHARE, CO2) and df[target].isna().any():
        raise ValueError("Incomplete validated measurements for this target")
    daily = df.groupby("date")
    if daily.station_id.nunique().min() != df.station_id.nunique():
        raise ValueError("Station coverage changes across dates")
    daily = daily[[GEN, USE, CO2, "renewable_energy_mwh"]].sum(min_count=1)
    if len(daily) != len(pd.date_range(daily.index.min(), daily.index.max())):
        raise ValueError("Missing dates in history")
    freq = FREQ[frequency]
    grouped = daily.resample(freq)
    totals = grouped.sum(min_count=1)
    if frequency != "Daily":
        totals = totals[
            grouped.size()
            == (7 if frequency == "Weekly" else totals.index.days_in_month)
        ]
    ts = (
        100 * totals.renewable_energy_mwh / totals[GEN]
        if target == SHARE
        else totals[target]
    )
    if len(ts) < 12 or ts.isna().any():
        raise ValueError(
            f"Need 12 complete {frequency.lower()} periods, found {ts.count()}"
        )
    return ts.asfreq(freq)


def project(name, train, dates):
    n = len(dates)
    y = train.to_numpy(dtype=float)
    band = None
    if name in ("Naive", "Mean"):
        model = y[-1] if name == "Naive" else y.mean()
        pred = np.repeat(model, n)
    elif name == "ARIMA":
        from statsmodels.tsa.arima.model import ARIMA

        model = ARIMA(train, order=(1, 1, 1)).fit()
        if not model.mle_retvals["converged"]:
            raise ValueError("ARIMA did not converge")
        result = model.get_forecast(n)
        pred = result.predicted_mean.to_numpy()
        band = result.conf_int(alpha=0.05).to_numpy()
    elif name == "Prophet":
        from prophet import Prophet

        model = Prophet(
            yearly_seasonality=False, daily_seasonality=False, uncertainty_samples=0
        )
        model.fit(pd.DataFrame({"ds": train.index, "y": y}))
        pred = model.predict(pd.DataFrame({"ds": dates})).yhat.to_numpy()
    elif name in ("XGBoost", "LSTM"):
        from sklearn.preprocessing import StandardScaler

        scaler = StandardScaler().fit(y[:, None])
        scaled = scaler.transform(y[:, None]).ravel()
        windows = np.lib.stride_tricks.sliding_window_view(scaled, 8)
        x, t = windows[:, :-1], windows[:, -1]
        if name == "XGBoost":
            from xgboost import XGBRegressor

            estimator = XGBRegressor(
                max_depth=2, n_estimators=40, n_jobs=1, random_state=42
            )
            estimator.fit(x, t)
        else:
            import tensorflow as tf

            tf.keras.utils.set_random_seed(42)
            estimator = tf.keras.Sequential(
                [
                    tf.keras.Input((7, 1)),
                    tf.keras.layers.LSTM(12),
                    tf.keras.layers.Dense(1),
                ]
            )
            estimator.compile(optimizer="adam", loss="mse")
            for _ in range(25):
                estimator.train_on_batch(x[:, :, None], t[:, None])
        seq = list(scaled)
        for _ in dates:
            lag = np.array(seq[-7:])[None, :]
            value = (
                estimator.predict(lag)[0]
                if name == "XGBoost"
                else estimator(lag[:, :, None], training=False).numpy()[0, 0]
            )
            seq.append(float(value))
        pred = scaler.inverse_transform(np.array(seq[-n:])[:, None]).ravel()
        model = (
            scaler,
            estimator
            if name == "XGBoost"
            else (estimator.to_json(), estimator.get_weights()),
            scaled[-7:],
        )
    else:
        raise ValueError("Unknown model")
    if not np.isfinite(pred).all() or (
        band is not None and not np.isfinite(band).all()
    ):
        raise ValueError("Nonfinite model output")
    return model, pred, band


def fit(name, ts):
    # Three disjoint validation blocks, identical for each model.
    width = min(3, (len(ts) - 9) // 3)
    folds = []
    for i in range(len(ts) - 3 * width, len(ts), width):
        train, test = ts.iloc[:i], ts.iloc[i : i + width]
        _, pred, _ = project(name, train, test.index)
        folds.extend(
            dict(
                date=str(day.date()),
                train_end=str(train.index[-1].date()),
                actual=float(actual),
                predicted=float(value),
            )
            for (day, actual), value in zip(test.items(), pred, strict=True)
        )
    scores = evaluate_metrics(
        [r["actual"] for r in folds], [r["predicted"] for r in folds]
    )
    dates = pd.date_range(ts.index[-1], periods=32, freq=ts.index.freq)[1:]
    model, pred, band = project(name, ts, dates)
    future = [
        dict(
            date=str(day.date()),
            predicted=float(pred[i]),
            **(
                {"lower": float(band[i, 0]), "upper": float(band[i, 1])}
                if band is not None
                else {}
            ),
        )
        for i, day in enumerate(dates)
    ]
    return model, dict(
        model=name,
        metrics=scores,
        validation=folds,
        future=future,
        training=[str(ts.index[0].date()), str(ts.index[-1].date())],
        observations=len(ts),
        generated=datetime.now(timezone.utc).isoformat(),
    )


def run(name, ts, horizon, refresh=False):
    import json

    key = joblib.hash((VERSION, name, ts.index.asi8, ts.index.freqstr, ts.values))
    folder = CACHE / key
    results = folder / "results.json"
    with LOCK:
        if refresh or not results.exists():
            model, data = fit(name, ts)
            folder.mkdir(parents=True, exist_ok=True)
            joblib.dump(model, folder / "trained.joblib")
            temp = folder / "results.tmp"
            temp.write_text(json.dumps(data, allow_nan=False))
            temp.replace(results)
        data = json.loads(results.read_text())
    data["future"] = data["future"][:horizon]
    return data


def compare(ts, horizon, names=MODELS, refresh=False):
    results = []
    for name in names:
        if name == "LSTM" and len(ts) < 24:
            results.append(
                dict(
                    model=name,
                    unavailable="Requires 24 periods for the neural training policy",
                )
            )
            continue
        try:
            results.append(run(name, ts, horizon, refresh))
        except Exception as e:
            logging.exception("Model failed: %s", name)
            results.append(
                dict(
                    model=name,
                    unavailable=f"{type(e).__name__} during training. See server log.",
                )
            )
    eligible = [r for r in results if "metrics" in r]
    best = (
        min(eligible, key=lambda r: r["metrics"]["mae"])["model"]
        if len(eligible) > 1
        else None
    )
    return dict(
        results=results,
        best=best,
        warning="Short sample. Exploratory results only." if len(ts) < 100 else None,
    )


if __name__ == "__main__":
    from app.data_loader import load_main_df

    for target in (USE, GEN):
        result = compare(periods(load_main_df(), target, "Daily"), 7, refresh=True)
        print(
            target,
            [
                (r["model"], r.get("metrics", r.get("unavailable")))
                for r in result["results"]
            ],
        )
