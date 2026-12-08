# backend/app/main.py
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from app.api import maintenance
import os

# === Load environment variables ===
load_dotenv()

# === Gemini Configuration ===
try:
    import google.generativeai as genai
    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

    if GEMINI_API_KEY:
        try:
            genai.configure(api_key=GEMINI_API_KEY)
            print("\n🔍 Checking Gemini Configuration...")
            print("✅ Gemini SDK Version:", genai.__version__)

            # Safely list Gemini models
            models = [m.name for m in genai.list_models()]
            core_models = [m for m in models if "gemini" in m.lower()]
            print("🔹 Available Gemini Models (filtered):")
            for name in core_models[:10]:  # Limit to avoid flooding logs
                print(f"   - {name}")

            print("✅ Gemini connection verified successfully.\n")

        except Exception as e:
            print(f"❌ Gemini initialization failed: {e}\n")
    else:
        print("⚠️ GEMINI_API_KEY not found in environment. AI Summary will use fallback mode.\n")

except ImportError:
    print("⚠️ google-generativeai library not installed. Gemini features disabled.\n")


# === Routers ===
from app.api import ai_summary
from app.api.routes import router as api_router

# Optional modular routes (if you’ve implemented them)
from app.routes.analytics import router as analytics_router
from app.routes.forecast import router as forecast_router


# === FastAPI App ===
app = FastAPI(title="EnerSense API", version="2.0.0")


# === CORS Middleware ===
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# === Route Registration ===
app.include_router(api_router, prefix="/api")
app.include_router(ai_summary.router, prefix="/api", tags=["AI Summary"])

# Include analytics and forecasting modules if present
app.include_router(analytics_router, prefix="/api", tags=["Analytics"])
app.include_router(forecast_router, prefix="/api", tags=["Forecasting"])


# === Root Endpoint ===
@app.get("/")
def root():
    """Backend status + key environment diagnostics"""
    return {
        "message": "✅ EnerSense Backend Running Successfully",
        "gemini_key_loaded": bool(os.getenv("GEMINI_API_KEY")),
        "data_path": os.getenv("DATA_MAIN", "datasets/indian_city_energy_may.csv"),
    }


# === Local Run Support ===
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
