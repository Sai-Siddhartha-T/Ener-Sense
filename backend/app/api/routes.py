# backend/app/api/routes.py
from fastapi import APIRouter, HTTPException, Query
from app.data_loader import load_main_df
from app.forecasts import forecast_with_model   # ✅ correct import (main model logic file)
from app.routes.anomaly import detect_anomalies  # ✅ fixed import path for anomaly detection
import pandas as pd
import numpy as np
from scipy import stats

router = APIRouter()

# --- helper anomaly detection function (z-score based)
def detect_anomalies_df(df: pd.DataFrame, value_col="energy_consumed_mwh", z_thresh=2.5):
    """
    Returns list of anomalies and basic metrics.
    Uses group-wise z-score on value_col (global-level).
    """
    out = []
    if value_col not in df.columns:
        return out

    series = pd.to_numeric(df[value_col], errors="coerce").fillna(0)
    # Use rolling z-score to capture local context if long series; fallback to global zscore
    if len(series) >= 10:
        z = (series - series.mean()) / (series.std() if series.std() != 0 else 1)
    else:
        z = np.zeros_like(series)
    for idx, score in enumerate(z):
        if abs(score) >= z_thresh:
            rec = df.iloc[idx].to_dict()
            rec_val = float(series.iloc[idx])
            rec_date = pd.to_datetime(df.iloc[idx]['date']).strftime("%Y-%m-%d") if 'date' in df.columns else None
            out.append({
                "city": str(rec.get("city", rec.get("city_name", "Unknown"))),
                "date": rec_date,
                "value": rec_val,
                "z_score": float(score),
                "type": "Over-consumption" if score > 0 else "Under-consumption"
            })
    return out


# =====================================================
# 📊 DATA SUMMARY ROUTE
# =====================================================
@router.get("/data/summary")
def data_summary():
    df = load_main_df()
    total_gen = float(df["energy_generated_mwh"].sum()) if "energy_generated_mwh" in df.columns else 0.0
    total_cons = float(df["energy_consumed_mwh"].sum()) if "energy_consumed_mwh" in df.columns else 0.0
    renewable = float(df["renewable_energy_mwh"].sum()) if "renewable_energy_mwh" in df.columns else 0.0
    peak_load = float(df["peak_load_mw"].max()) if "peak_load_mw" in df.columns else None

    return {
        "total_generated_mwh": round(total_gen, 2),
        "total_consumed_mwh": round(total_cons, 2),
        "renewable_share_percent": round((renewable / total_gen * 100) if total_gen > 0 else 0.0, 2),
        "peak_load_mw": round(peak_load, 2) if peak_load is not None else None,
    }


# =====================================================
# 📈 TIME SERIES ROUTE
# =====================================================
@router.get("/timeseries")
def timeseries(city: str = None, limit: int = 365):
    df = load_main_df(city)
    df = df.sort_values("date").tail(limit)
    return {
        "dates": df["date"].dt.strftime("%Y-%m-%d").tolist(),
        "generated": df["energy_generated_mwh"].fillna(0).tolist() if "energy_generated_mwh" in df.columns else [],
        "consumed": df["energy_consumed_mwh"].fillna(0).tolist() if "energy_consumed_mwh" in df.columns else [],
        "carbon_emissions": df["carbon_emissions_kgco2"].fillna(0).tolist() if "carbon_emissions_kgco2" in df.columns else [],
    }


# =====================================================
# 🏙️ CITY SUMMARY ROUTE
# =====================================================
@router.get("/city_summary")
def city_summary():
    df = load_main_df()
    city_col = "city" if "city" in df.columns else ("city_name" if "city_name" in df.columns else None)

    if city_col is None:
        raise HTTPException(status_code=500, detail="No city column found in dataset")

    numeric_cols = [
        "energy_generated_mwh", "energy_consumed_mwh", "renewable_energy_mwh",
        "carbon_emissions_kgco2", "reliability_index", "downtime_hours", "renewable_share_percent"
    ]
    for col in numeric_cols:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0)

    grouped = df.groupby(city_col).agg({
        "energy_generated_mwh": "sum",
        "energy_consumed_mwh": "sum",
        "renewable_energy_mwh": "sum",
        "carbon_emissions_kgco2": "mean",
        "reliability_index": "mean",
        "downtime_hours": "mean",
        "renewable_share_percent": "mean",
    }).reset_index()

    grouped = grouped.rename(columns={city_col: "city_name"})
    grouped = grouped.sort_values("energy_generated_mwh", ascending=False)

    print("\n✅ City Summary Data:")
    print(grouped.head())

    return grouped.to_dict(orient="records")


# =====================================================
# 🏙️ CITY LIST ROUTE
# =====================================================
@router.get("/cities")
def get_city_list():
    df = load_main_df()

    # detect column
    city_col = "city" if "city" in df.columns else "city_name"
    if city_col not in df.columns:
        raise HTTPException(status_code=500, detail="No city column found in dataset")

    # normalize and deduplicate
    cities = (
        df[city_col]
        .dropna()
        .astype(str)
        .str.strip()
        .str.title()
        .unique()
        .tolist()
    )

    cities = sorted(set(cities))
    print("✅ Available cities:", cities)

    if not cities:
        raise HTTPException(status_code=404, detail="No valid cities found in dataset")

    return {"cities": ["All Cities"] + cities}

# =====================================================
# ⚡ ANOMALY DETECTION
# =====================================================
@router.get("/anomalies")
def anomalies(city: str | None = Query(None, description="City name (optional). Use 'All' or empty to aggregate all cities."),
              z_thresh: float = Query(2.5, description="Z-score threshold for anomaly detection (default 2.5)")):
    """
    Detect anomalies on energy_consumed_mwh (by default). Returns per-city heatmap counts,
    a detailed list of anomalies (date, city, value, type), and summary metrics.
    """
    df = load_main_df()
    # normalize city column
    city_col = "city" if "city" in df.columns else ("city_name" if "city_name" in df.columns else None)
    if city_col is None:
        raise HTTPException(status_code=500, detail="No city column present in dataset.")

    # ensure numeric columns
    if "energy_consumed_mwh" in df.columns:
        df["energy_consumed_mwh"] = pd.to_numeric(df["energy_consumed_mwh"], errors="coerce").fillna(0)

    # Normalize city strings
    df[city_col] = df[city_col].astype(str).str.strip().str.title()

    # Optional city filter
    if city and city.lower() not in ["all", "all cities", ""]:
        sel_city = city.strip().title()
        df_sel = df[df[city_col] == sel_city].copy()
    else:
        df_sel = df.copy()

    if df_sel.empty:
        return {
            "anomalies_detected": 0,
            "anomaly_rate_percent": 0.0,
            "energy_loss_estimate_mwh": 0.0,
            "renewable": 0.0,
            "non_renewable": 0.0,
            "details": [],
            "heatmap": [],
            "y_axis_label": "Energy Consumed (MWh)"
        }

    # ensure date
    if "date" in df_sel.columns:
        df_sel["date"] = pd.to_datetime(df_sel["date"], errors="coerce")
        df_sel = df_sel.dropna(subset=["date"]).sort_values("date").reset_index(drop=True)

    # detect anomalies (global on selected set)
    anomalies_list = detect_anomalies_df(df_sel, value_col="energy_consumed_mwh", z_thresh=z_thresh)

    # estimate loss: sum of positive deviations (value - mean) for over-consumption anomalies
    if anomalies_list:
        vals = [a["value"] for a in anomalies_list if a["type"] == "Over-consumption"]
        mean_val = float(df_sel["energy_consumed_mwh"].mean()) if "energy_consumed_mwh" in df_sel.columns else 0.0
        # simple loss estimate: sum(max(0, val - mean))
        energy_loss = float(sum(max(0.0, v - mean_val) for v in vals))
    else:
        energy_loss = 0.0

    total_records = len(df_sel)
    anomalies_detected = len(anomalies_list)
    anomaly_rate = round((anomalies_detected / total_records * 100) if total_records > 0 else 0.0, 2)

    renewable_total = float(df_sel["renewable_energy_mwh"].sum()) if "renewable_energy_mwh" in df_sel.columns else 0.0
    gen_total = float(df_sel["energy_generated_mwh"].sum()) if "energy_generated_mwh" in df_sel.columns else (renewable_total + 0.0)
    non_renew_total = gen_total - renewable_total

    # heatmap: anomalie count per city (full dataset)
    counts = df.groupby(city_col).apply(lambda g: len(detect_anomalies_df(g.reset_index(drop=True), value_col="energy_consumed_mwh", z_thresh=z_thresh))).to_dict()
    heatmap = [{"city": k, "anomaly_count": int(v)} for k, v in counts.items()]

    # For plotly/recharts line data: aggregate anomalies by date for selected city
    details_by_date = pd.DataFrame(anomalies_list)
    if not details_by_date.empty:
        details_by_date = details_by_date.sort_values("date")
    details = anomalies_list

    return {
        "anomalies_detected": anomalies_detected,
        "anomaly_rate_percent": anomaly_rate,
        "energy_loss_estimate_mwh": round(energy_loss, 2),
        "renewable": round(renewable_total, 2),
        "non_renewable": round(non_renew_total, 2),
        "details": details,  # list of anomaly dicts
        "heatmap": heatmap,
        "total_records": total_records,
        "y_axis_label": "Energy Consumed (MWh)",
    }

# =====================================================
# 🧰 MAINTENANCE ROUTE
# =====================================================
@router.get("/maintenance")
def maintenance(city: str = None):
    df = load_main_df(city)
    if df.empty:
        raise HTTPException(status_code=404, detail="No maintenance data found for this city.")
    out = df[[
        "city", "station_id", "operator_name", "last_maintenance_date",
        "next_scheduled_maintenance", "status", "station_age_years"
    ]].rename(columns={"city": "city_name"})
    return out.to_dict(orient="records")


# =====================================================
# 🔮 FORECASTING ROUTE (FINAL FIXED)
# =====================================================
@router.get("/forecast")
def forecast_api(
    model: str = Query("ARIMA", description="Forecast model type"),
    horizon: int = Query(30, description="Forecast horizon (days)"),
    city: str = Query("", description="City name or 'All Cities'"),
    target: str = Query("energy_generated_mwh", description="Target metric"),
    frequency: str = Query("Daily", description="Frequency: Daily/Weekly/Monthly"),
):
    print(f"🔹 Forecast Request — Model: {model}, City: {city or 'All'}, Target: {target}, Frequency: {frequency}")
    df = load_main_df()

    if target not in df.columns:
        raise HTTPException(status_code=400, detail=f"Invalid target column: {target}")

    city_col = "city" if "city" in df.columns else "city_name"
    df[city_col] = df[city_col].astype(str).str.strip().str.title()

    # 🏙️ Filter by city
    if not city or city.lower() in ["all", "all cities"]:
        df_grouped = df.groupby("date", as_index=False)[target].sum()
        print(f"📊 Aggregation: SUM (All Cities) — {len(df_grouped)} records")
    else:
        df_grouped = df[df[city_col] == city.title()]
        print(f"📊 Aggregation: Filtered ({city}) — {len(df_grouped)} records")

    df_grouped["date"] = pd.to_datetime(df_grouped["date"], errors="coerce", infer_datetime_format=True)
    df_grouped = df_grouped.dropna(subset=["date"]).sort_values("date")

    # 🕒 Frequency mapping
    freq_map = {"Daily": "D", "Weekly": "W", "Monthly": "M"}
    freq_code = freq_map.get(frequency, "D")

    # ✅ FIX: resample only numeric columns
    numeric_cols = df_grouped.select_dtypes(include=["number"]).columns.tolist()
    if target not in numeric_cols:
        numeric_cols.append(target)
    df_grouped[target] = pd.to_numeric(df_grouped[target], errors="coerce")

    df_resampled = (
        df_grouped[["date"] + numeric_cols]
        .set_index("date")
        .resample(freq_code)
        .mean(numeric_only=True)
        .rolling(window=2, min_periods=1)
        .mean()
        .reset_index()
    )

    print(f"✅ Resampled {frequency} — {len(df_resampled)} rows")

    if df_resampled.empty or df_resampled[target].nunique() <= 1:
        raise HTTPException(status_code=400, detail="Insufficient data variation for forecasting.")

    # 🧠 Run forecast safely
    try:
        dates, actual, predicted, metrics = forecast_with_model(
            df_resampled[["date", target]],
            model,
            horizon,
            city or "All Cities",
            target
        )
    except TypeError:
        dates, actual, predicted, metrics = forecast_with_model(
            df_resampled[["date", target]],
            model,
            horizon,
            city or "All Cities"
        )

    return {
        "dates": dates,
        "actual": actual,
        "predicted": predicted,
        "metrics": metrics,
        "city": city or "All Cities",
        "target": target,
        "frequency": frequency,
    }

