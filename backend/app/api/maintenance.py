from fastapi import APIRouter, Query
from datetime import datetime
import pandas as pd
import os

router = APIRouter()

# ✅ Use your dataset path
DATA_PATH = r"C:\Ener-Sense\backend\datasets\indian_city_energy_may.csv"


def load_data():
    """Load and preprocess dataset safely with auto-detected columns."""
    if not os.path.exists(DATA_PATH):
        raise FileNotFoundError(f"Dataset not found at {DATA_PATH}")

    df = pd.read_csv(DATA_PATH)
    df.columns = [c.strip().lower() for c in df.columns]

    # Auto-detect key columns (case-insensitive search)
    city_col = next((c for c in df.columns if "city" in c), None)
    station_col = next((c for c in df.columns if "station" in c or "site" in c), None)
    operator_col = next((c for c in df.columns if "operator" in c or "technician" in c), None)
    status_col = next((c for c in df.columns if "status" in c), None)
    last_col = next((c for c in df.columns if "last" in c and "maint" in c), None)
    next_col = next((c for c in df.columns if "next" in c and "maint" in c), None)
    age_col = next((c for c in df.columns if "age" in c), None)

    # Parse maintenance dates
    if last_col:
        df[last_col] = pd.to_datetime(df[last_col], errors="coerce", dayfirst=True)
    if next_col:
        df[next_col] = pd.to_datetime(df[next_col], errors="coerce", dayfirst=True)

    # Compute remaining days
    if next_col:
        df["days_to_next"] = (df[next_col] - datetime.now()).dt.days.fillna(0).astype(int)
    else:
        df["days_to_next"] = 0

    cols = {
        "city": city_col,
        "station": station_col,
        "operator": operator_col,
        "status": status_col,
        "last": last_col,
        "next": next_col,
        "age": age_col,
        "days_to_next": "days_to_next",
    }

    return df, cols


@router.get("/maintenance")
def get_maintenance(city: str = Query(None), status: str = Query(None)):
    """Fetch filtered maintenance data."""
    df, cols = load_data()

    city_col = cols["city"]
    status_col = cols["status"]

    # Filter safely
    if city and city_col in df.columns:
        df = df[df[city_col].str.lower() == city.lower()]
    if status and status_col in df.columns:
        df = df[df[status_col].str.lower() == status.lower()]

    # Summary calculations
    summary = {
        "total_records": int(len(df)),
        "due_soon": int(len(df[df["days_to_next"] <= 10])),
        "overdue": int(len(df[df["days_to_next"] < 0])),
        "on_standby": int(len(df[df[status_col].str.lower() == "standby"])) if status_col else 0,
    }

    # Build final dataframe for frontend
    keep_cols = [col for col in cols.values() if col and col in df.columns]
    df_display = df[keep_cols].sort_values(by="days_to_next", ascending=True)

    # Rename columns for frontend readability
    rename_map = {
        cols["city"]: "City",
        cols["station"]: "Station",
        cols["operator"]: "Operator",
        cols["last"]: "Last",
        cols["next"]: "Next",
        cols["status"]: "Status",
        cols["age"]: "Age",
        "days_to_next": "Days_To_Next",
    }
    rename_map = {k: v for k, v in rename_map.items() if k in df_display.columns}
    df_display = df_display.rename(columns=rename_map)

    return {"summary": summary, "records": df_display.to_dict(orient="records")}


@router.post("/maintenance_ai")
def maintenance_ai():
    """Fallback AI maintenance insights."""
    insights = [
        "🧠 Prioritize stations with <10 days remaining for maintenance.",
        "⚙️ Deploy additional maintenance crews in high-load cities like Delhi or Pune.",
        "📊 Optimize schedules using predictive analytics to minimize downtime.",
    ]
    return {"insights": insights}
