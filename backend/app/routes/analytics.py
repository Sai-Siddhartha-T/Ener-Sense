# backend/app/routes/analytics.py
from fastapi import APIRouter, HTTPException
from app.data_loader import load_main_df
import pandas as pd

router = APIRouter()

@router.get("/analytics")
def get_analytics(city: str = None):
    try:
        df = load_main_df(city)
        if "city" in df.columns:
            grouped = df.groupby("city")[["energy_generated_mwh", "energy_consumed_mwh"]].sum().reset_index().rename(columns={"city":"city_name"})
        else:
            grouped = pd.DataFrame([{
                "city_name": "Overall",
                "energy_generated_mwh": df["energy_generated_mwh"].sum() if "energy_generated_mwh" in df.columns else 0,
                "energy_consumed_mwh": df["energy_consumed_mwh"].sum() if "energy_consumed_mwh" in df.columns else 0
            }])
        renewable_share = float(df["renewable_share_percent"].mean()) if "renewable_share_percent" in df.columns else 0.0
        daily = df.groupby("date")[["energy_generated_mwh", "energy_consumed_mwh"]].sum().reset_index()
        return {
            "cities": grouped.to_dict(orient="records"),
            "renewable_share": round(renewable_share, 2),
            "trend": {
                "dates": daily["date"].dt.strftime("%Y-%m-%d").tolist(),
                "generated": daily["energy_generated_mwh"].tolist(),
                "consumed": daily["energy_consumed_mwh"].tolist(),
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
