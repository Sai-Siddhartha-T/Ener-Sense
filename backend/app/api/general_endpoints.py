from fastapi import APIRouter
import pandas as pd
import os

router = APIRouter()

# ✅ Path to your dataset
DATA_PATH = r"C:\Ener-Sense\backend\datasets\indian_city_energy_may.csv"

# Load cities from dataset
def get_cities():
    if os.path.exists(DATA_PATH):
        df = pd.read_csv(DATA_PATH)
        df.columns = [c.strip().lower() for c in df.columns]
        city_col = next((c for c in df.columns if "city" in c), None)
        if city_col:
            return sorted(df[city_col].dropna().unique().tolist())
    return ["Delhi", "Mumbai", "Chennai", "Pune", "Hyderabad"]

# === 1️⃣ City list for dropdowns ===
@router.get("/cities")
def get_city_list():
    return {"cities": get_cities()}

# === 2️⃣ Energy summary placeholder ===
@router.get("/data/summary")
def get_data_summary():
    return {
        "total_energy_generated_mwh": 125000,
        "total_energy_consumed_mwh": 98000,
        "average_efficiency": 78.4,
        "peak_load_city": "Mumbai",
        "low_load_city": "Jaipur",
    }

# === 3️⃣ City-specific summary ===
@router.get("/city_summary")
def get_city_summary():
    return {
        "city": "Delhi",
        "generation": 34000,
        "consumption": 28000,
        "efficiency": 82.3,
        "rank": 1,
    }

# === 4️⃣ Time-series data (for analytics charts) ===
@router.get("/timeseries")
def get_timeseries(limit: int = 30):
    import datetime
    data = []
    for i in range(limit):
        data.append({
            "date": (datetime.datetime.now() - datetime.timedelta(days=i)).strftime("%Y-%m-%d"),
            "energy_generated_mwh": 1000 + i * 3,
            "energy_consumed_mwh": 850 + i * 2,
        })
    return {"data": list(reversed(data))}

# === 5️⃣ AI Summary (Gemini-ready placeholder) ===
@router.get("/ai_summary")
def ai_summary():
    insights = [
        "⚡ Power generation efficiency increased by 2.5% over the last 7 days.",
        "🌆 Delhi and Pune achieved stable load balancing across stations.",
        "💡 Predicted 12% cost savings next month due to better scheduling.",
    ]
    return {"ai_summary": insights}

# === 6️⃣ Anomalies placeholder ===
@router.get("/anomalies")
def anomalies():
    return {
        "detected": 3,
        "recent": [
            {"city": "Hyderabad", "issue": "Sudden drop in output", "timestamp": "2025-10-10"},
            {"city": "Delhi", "issue": "Overheating risk", "timestamp": "2025-10-09"},
            {"city": "Pune", "issue": "Voltage fluctuation", "timestamp": "2025-10-08"},
        ],
    }

# === 7️⃣ Analytics overview ===
@router.get("/analytics")
def analytics():
    return {
        "total_cities": 10,
        "total_stations": 120,
        "avg_downtime_hours": 4.3,
        "maintenance_compliance_rate": 92.5,
        "ai_health_index": 87.6,
    }
