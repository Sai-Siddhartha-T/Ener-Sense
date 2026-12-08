from fastapi import APIRouter, Query, HTTPException
from app.data_loader import load_main_df
from app.forecasts import forecast_with_model

router = APIRouter()

@router.get("/forecast")
def get_forecast(
    model: str = Query("ARIMA", description="Model name (ARIMA, LSTM, Prophet, XGBoost)"),
    horizon: int = Query(30, description="Number of days to forecast"),
    city: str = Query(None, description="Optional city name")
):
    """
    Generate energy forecast using AI/ML models for a given horizon.
    """
    try:
        df = load_main_df(city)
        future_dates, actual, predicted, metrics = forecast_with_model(df, model, horizon)

        if not predicted or len(predicted) == 0:
            raise HTTPException(status_code=400, detail="Forecast generation failed.")

        response = {
            "dates": future_dates,
            "actual": actual if actual else [],
            "predicted": predicted,
            "metrics": metrics if metrics else {"RMSE": "-", "MAE": "-"},
        }

        return response

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
