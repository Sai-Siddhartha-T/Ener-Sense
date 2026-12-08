# backend/app/forecasts.py (replace forecast_with_model)
import numpy as np
import pandas as pd
from sklearn.preprocessing import MinMaxScaler
from sklearn.metrics import mean_squared_error, mean_absolute_error
from .ml_utils import evaluate_metrics
import warnings
warnings.filterwarnings("ignore")

try:
    from statsmodels.tsa.arima.model import ARIMA
except:
    ARIMA = None

try:
    from prophet import Prophet
except:
    Prophet = None

try:
    from xgboost import XGBRegressor
except:
    XGBRegressor = None

try:
    import tensorflow as tf
    from tensorflow.keras import layers, models, callbacks
except:
    tf = None


def forecast_with_model(df, model_name="lstm", horizon=30, station=None, target_col="energy_generated_mwh"):
    """
    Generalized forecasting function supporting dynamic target columns (ARIMA, Prophet, LSTM, XGBoost).
    """
    model_name = model_name.lower()
    df = df.copy()

    if target_col not in df.columns:
        raise ValueError(f"Target column '{target_col}' not found in DataFrame. Available columns: {df.columns.tolist()}")

    # Select the target time series dynamically
    ts = df[target_col].astype(float)
    ts.index = pd.to_datetime(df["date"])
    ts = ts.sort_index().fillna(method="ffill").fillna(0)
    if ts.empty:
        return [], [], [], {"rmse": None, "mae": None, "mape": None}

    future_dates = pd.date_range(ts.index[-1] + pd.Timedelta(days=1), periods=horizon).date.tolist()

    # Normalize for ML models
    scaler = MinMaxScaler()
    scaled = scaler.fit_transform(ts.values.reshape(-1, 1)).flatten()

    # ---------- ARIMA ----------
    if model_name == "arima" and ARIMA is not None:
        try:
            order = (3, 1, 2) if len(ts) > 50 else (1, 1, 1)
            model = ARIMA(ts, order=order)
            result = model.fit()
            forecast = result.forecast(steps=horizon)
            actual = ts[-horizon:]
            metrics = evaluate_metrics(actual, forecast)
            return future_dates, actual.tolist(), forecast.tolist(), metrics
        except Exception as e:
            print("ARIMA failed:", e)

    # ---------- Prophet ----------
    if model_name == "Regression" and Prophet is not None:
        try:
            pdf = pd.DataFrame({"ds": ts.index, "y": ts.values})
            model = Prophet(daily_seasonality=True, weekly_seasonality=True)
            model.fit(pdf)
            future = model.make_future_dataframe(periods=horizon)
            forecast = model.predict(future)
            preds = forecast["yhat"].values[-horizon:]
            actual = ts[-horizon:]
            metrics = evaluate_metrics(actual, preds)
            return future_dates, actual.tolist(), preds.tolist(), metrics
        except Exception as e:
            print("Regression failed:", e)

    # ---------- LSTM ----------
    if model_name == "lstm" and tf is not None:
        try:
            window = 14
            X, y = [], []
            for i in range(window, len(scaled)):
                X.append(scaled[i - window:i])
                y.append(scaled[i])
            X, y = np.array(X), np.array(y)

            X = X.reshape((X.shape[0], X.shape[1], 1))

            model = models.Sequential([
                layers.LSTM(128, activation='tanh', return_sequences=False),
                layers.Dense(64, activation='relu'),
                layers.Dense(1)
            ])
            model.compile(optimizer='adam', loss='mse')
            es = callbacks.EarlyStopping(patience=5, restore_best_weights=True)
            model.fit(X, y, epochs=40, batch_size=16, verbose=0, callbacks=[es])

            # Forecasting loop
            pred_seq = list(scaled[-window:])
            preds = []
            for _ in range(horizon):
                x_input = np.array(pred_seq[-window:]).reshape((1, window, 1))
                pred = model.predict(x_input, verbose=0)[0][0]
                preds.append(pred)
                pred_seq.append(pred)

            preds_inv = scaler.inverse_transform(np.array(preds).reshape(-1, 1)).flatten()
            actual = ts[-horizon:]
            metrics = evaluate_metrics(actual, preds_inv)
            return future_dates, actual.tolist(), preds_inv.tolist(), metrics
        except Exception as e:
            print("LSTM failed:", e)

       # ---------- XGBoost ----------
    if model_name in ["xgboost", "xgb"] and XGBRegressor is not None:
        try:
            # Feature engineering
            df_feat = pd.DataFrame({"y": scaled})
            lag_window = min(7, len(df_feat) - 1)  # prevent short series crash
            for lag in range(1, lag_window + 1):
                df_feat[f"lag_{lag}"] = df_feat["y"].shift(lag)
            df_feat["rolling_mean"] = df_feat["y"].rolling(window=lag_window, min_periods=1).mean()
            df_feat.dropna(inplace=True)

            X = df_feat.drop(columns=["y"]).values
            y = df_feat["y"].values

            model = XGBRegressor(
                n_estimators=200,
                max_depth=4,
                learning_rate=0.05,
                subsample=0.8,
                colsample_bytree=0.8,
                random_state=42,
            )
            model.fit(X, y)

            # Dynamic prediction loop
            pred_seq = list(scaled[-lag_window:])
            preds = []
            for _ in range(horizon):
                # adaptively build the feature vector with correct shape
                lags = np.array(pred_seq[-lag_window:])
                rolling = np.mean(lags)
                feat = np.append(lags, rolling).reshape(1, -1)
                pred = model.predict(feat)[0]
                preds.append(pred)
                pred_seq.append(pred)

            preds_inv = scaler.inverse_transform(np.array(preds).reshape(-1, 1)).flatten()
            actual = ts[-min(horizon, len(ts)):]
            metrics = evaluate_metrics(actual, preds_inv[: len(actual)])
            return future_dates, actual.tolist(), preds_inv.tolist(), metrics

        except Exception as e:
            print("XGBoost failed:", e)


    # ---------- Fallback ----------
    print("⚠️ All models failed, returning static mean forecast")
    preds = [float(ts.mean())] * horizon
    actual = ts[-horizon:]
    metrics = evaluate_metrics(actual, preds)
    return future_dates, actual.tolist(), preds, metrics
