# backend/app/routes/anomaly.py
import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest

def detect_anomalies(df, value_col="energy_consumed_mwh", city_col="city", contamination=0.05):
    """
    Detect anomalies in energy usage using Isolation Forest.
    """
    df = df.copy()
    df[value_col] = pd.to_numeric(df[value_col], errors="coerce").fillna(0)
    df["date"] = pd.to_datetime(df["date"], errors="coerce")
    
    if df.empty or df[value_col].nunique() <= 1:
        return []

    # Train Isolation Forest per city to detect local outliers
    anomalies = []
    for city, subset in df.groupby(city_col):
        if len(subset) < 10:
            continue
        model = IsolationForest(contamination=contamination, random_state=42)
        subset["anomaly_flag"] = model.fit_predict(subset[[value_col]])
        city_anomalies = subset[subset["anomaly_flag"] == -1]
        for _, row in city_anomalies.iterrows():
            anomalies.append({
                "city": city,
                "date": row["date"].strftime("%Y-%m-%d"),
                "value": row[value_col],
                "type": "Over-consumption" if row[value_col] > subset[value_col].mean() else "Under-consumption",
            })

    print(f"✅ Detected {len(anomalies)} anomalies across {df[city_col].nunique()} cities.")
    return anomalies
