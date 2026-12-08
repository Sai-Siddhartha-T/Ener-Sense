# backend/app/ml_utils.py
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
import warnings
warnings.filterwarnings("ignore")

def evaluate_metrics(y_true, y_pred):
    """
    Compute RMSE, MAE, MAPE robustly without relying on sklearn's 'squared' kwarg.
    Aligns lengths (uses last n points).
    """
    y_true = np.array(y_true).astype(float)
    y_pred = np.array(y_pred).astype(float)
    if y_true.size == 0 or y_pred.size == 0:
        return {"rmse": None, "mae": None, "mape": None}

    # align lengths: compare last min(len(true), len(pred)) points
    n = min(len(y_true), len(y_pred))
    y_true = y_true[-n:]
    y_pred = y_pred[:n]

    rmse = float(np.sqrt(np.mean((y_true - y_pred) ** 2)))
    mae = float(np.mean(np.abs(y_true - y_pred)))
    with np.errstate(divide='ignore', invalid='ignore'):
        mape = float(np.mean(np.abs((y_true - y_pred) / (y_true + 1e-9))) * 100)

    return {"rmse": rmse, "mae": mae, "mape": mape}


def train_xgb_like(ts_series):
    """
    Quick tree-based regressor trained on lag features.
    This acts as a fallback when XGBoost isn't installed.
    """
    df = pd.DataFrame({"y": ts_series})
    max_lag = 7
    for lag in range(1, max_lag + 1):
        df[f"lag_{lag}"] = df["y"].shift(lag)
    df = df.dropna()
    if df.empty:
        raise ValueError("Not enough data to train lag model")
    X = df[[c for c in df.columns if c.startswith("lag_")]]
    y = df["y"]
    model = RandomForestRegressor(n_estimators=100, random_state=42)
    model.fit(X, y)
    return model


def predict_with_lag_model(model, series, horizon=30):
    """
    Rolling prediction with a trained lag model.
    """
    last_window = list(series[-7:])
    preds = []
    for i in range(horizon):
        x = np.array(last_window[-7:]).reshape(1, -1)
        p = model.predict(x)[0]
        preds.append(float(p))
        last_window.append(p)
    return preds
