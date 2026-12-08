# backend/app/data_loader.py
import pandas as pd
import os

# Base directory references
BASE_DIR = os.path.dirname(os.path.dirname(__file__))
DATA_DIR = os.path.join(BASE_DIR, "datasets")

# Dataset paths
DATA_PATHS = {
    "main": os.getenv("DATA_MAIN", os.path.join(DATA_DIR, "indian_city_energy_may.csv"))
}


def load_main_df(city: str = None) -> pd.DataFrame:
    """
    Loads the main dataset with automatic normalization:
      - Handles flexible column names
      - Detects and renames date columns
      - Converts numeric fields
      - Fills missing data
      - Supports city filtering
    """

    path = DATA_PATHS["main"]
    if not os.path.exists(path):
        raise FileNotFoundError(f"❌ Dataset not found at: {path}")

    # --- Load CSV ---
    df = pd.read_csv(path)
    df.columns = [c.strip().lower().replace(" ", "_") for c in df.columns]

    # --- Normalize column names ---
    rename_map = {
        "energy_generation_mwh": "energy_generated_mwh",
        "generation_mwh": "energy_generated_mwh",
        "power_generated": "energy_generated_mwh",
        "energy_produced": "energy_generated_mwh",

        "power_consumed": "energy_consumed_mwh",
        "consumption": "energy_consumed_mwh",
        "energy_usage": "energy_consumed_mwh",

        "renewable_share_%": "renewable_share_percent",
        "renewable_share": "renewable_share_percent",
        "renewables_%": "renewable_share_percent",
    }
    df.rename(columns={k: v for k, v in rename_map.items() if k in df.columns}, inplace=True)

    # --- Identify & rename date column ---
    date_col = next((c for c in df.columns if "date" in c), None)
    if not date_col:
        raise KeyError("❌ No date column found in dataset.")
    df.rename(columns={date_col: "date"}, inplace=True)

    # --- Parse & sort dates ---
    df["date"] = pd.to_datetime(df["date"], errors="coerce")
    df = df.dropna(subset=["date"]).sort_values("date").reset_index(drop=True)

    # --- Numeric conversion ---
    num_cols = [
        "energy_generated_mwh", "energy_consumed_mwh", "renewable_energy_mwh",
        "renewable_share_percent", "carbon_emissions_kgco2"
    ]
    for col in num_cols:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")

    # --- Fill missing values ---
    fill_forward = ["energy_generated_mwh", "energy_consumed_mwh"]
    for col in fill_forward:
        if col in df.columns:
            df[col] = df[col].fillna(method="ffill").fillna(0)

    if "renewable_energy_mwh" in df.columns:
        df["renewable_energy_mwh"] = df["renewable_energy_mwh"].fillna(0)
    if "renewable_share_percent" in df.columns:
        df["renewable_share_percent"] = df["renewable_share_percent"].fillna(0)

    # --- Normalize city column ---
    if "city_name" in df.columns and "city" not in df.columns:
        df.rename(columns={"city_name": "city"}, inplace=True)

    if city and "city" in df.columns:
        subset = df[df["city"].str.lower() == city.lower()]
        if not subset.empty:
            df = subset.reset_index(drop=True)

    # --- Final cleanup ---
    df = df.drop_duplicates().reset_index(drop=True)

    # --- Debug summary ---
    print("\n✅ Loaded dataset successfully:")
    print(f"Total Records: {len(df)}")
    print("Columns:", list(df.columns))
    print("Sample:\n", df.head(3))

    return df
