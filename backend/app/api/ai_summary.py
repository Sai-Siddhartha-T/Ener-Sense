# backend/app/api/ai_summary.py
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.data_loader import load_main_df
import os
import json

router = APIRouter()

# ===============================================================
# Optional Gemini AI Client Setup
# ===============================================================
try:
    import google.generativeai as genai
    GENAI_AVAILABLE = True
except Exception:
    genai = None
    GENAI_AVAILABLE = False


def _safe_generate_with_gemini(prompt: str):
    """
    Try calling google.generativeai with flexible SDK support.
    Returns a string or raises RuntimeError if unavailable.
    """
    if genai is None:
        raise RuntimeError("google.generativeai not installed")

    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY not set")

    model = os.getenv("GEMINI_MODEL", "models/gemini-flash-latest")
    genai.configure(api_key=api_key)

    # Handle different Gemini SDK versions
    try:
        if hasattr(genai, "generate_text"):
            resp = genai.generate_text(model=model, input=prompt)
            if hasattr(resp, "text"):
                return resp.text
            if isinstance(resp, dict) and "candidates" in resp:
                cand = resp["candidates"]
                if isinstance(cand, list) and cand:
                    return cand[0].get("output", str(cand[0]))
            return str(resp)
        elif hasattr(genai, "generate"):
            resp = genai.generate(model=model, prompt=prompt)
            if isinstance(resp, dict) and "candidates" in resp:
                cand = resp["candidates"]
                if isinstance(cand, list) and cand:
                    return cand[0].get("content", str(cand[0]))
            return str(resp)
        else:
            raise RuntimeError("Unknown Gemini client interface")
    except Exception as e:
        raise RuntimeError(f"Gemini call failed: {e}")


# ===============================================================
# Request Model for anomaly-based AI Summary
# ===============================================================
class AISummaryRequest(BaseModel):
    city: str | None = None
    anomalies_summary: dict | None = None


# ===============================================================
# POST Endpoint — Per-City Anomaly Summary
# ===============================================================
@router.post("/ai_summary")
def ai_summary(payload: AISummaryRequest):
    """
    Generate short AI suggestions for anomaly remediation per city.
    Falls back to a deterministic template if Gemini is not available.
    """
    gemini_key = os.getenv("GEMINI_API_KEY")
    context = {
        "city": payload.city or "All Cities",
        "anomalies_summary": payload.anomalies_summary or {}
    }

    # If Gemini available, try generating insights
    if GENAI_AVAILABLE and gemini_key:
        try:
            prompt = (
                f"You are an energy operations analyst. Given the anomalies summary:\n"
                f"{json.dumps(context, indent=2)}\n\n"
                "Provide:\n"
                "1️⃣ A short explanation of likely causes.\n"
                "2️⃣ Three prioritized actionable recommendations for energy management.\n"
                "3️⃣ One monitoring rule or threshold suggestion to prevent similar anomalies."
            )
            ai_text = _safe_generate_with_gemini(prompt)
            return {"ok": True, "insights": ai_text}
        except Exception as e:
            print("❌ Gemini (POST) AI Summary Error:", e)

    # --- Fallback summary ---
    anns = context["anomalies_summary"]
    count = anns.get("anomalies_detected", 0)
    loss = anns.get("energy_loss_estimate_mwh", 0.0)
    fallback = (
        f"City: {context['city']}. Detected {count} anomalies. Estimated energy loss: {loss:.2f} MWh. "
        "Possible causes include demand spikes, generator downtime, or faulty sensor data. "
        "Recommendations: (1) Audit top energy-consuming units; (2) verify data sensors; "
        "(3) schedule predictive maintenance. Monitoring rule: flag consumption > 2.5× weekly average."
    )
    return {"ok": True, "insights": fallback}


# ===============================================================
# GET Endpoint — Overall Gemini Energy Summary Across Cities
# ===============================================================
@router.get("/ai_summary")
def get_ai_summary():
    """
    Generate an AI summary (Gemini) of city-level energy dataset.
    If Gemini is unavailable, returns deterministic textual insights.
    """
    try:
        df = load_main_df()
        city_col = "city" if "city" in df.columns else ("city_name" if "city_name" in df.columns else None)
        if city_col is None:
            raise HTTPException(status_code=500, detail="No city column found in dataset")

        grouped = df.groupby(city_col).agg({
            "energy_generated_mwh": "sum",
            "energy_consumed_mwh": "sum",
            "renewable_energy_mwh": "sum" if "renewable_energy_mwh" in df.columns else (lambda s: 0),
            "renewable_share_percent": "mean" if "renewable_share_percent" in df.columns else (lambda s: 0),
            "carbon_emissions_kgco2": "mean" if "carbon_emissions_kgco2" in df.columns else (lambda s: 0),
            "reliability_index": "mean" if "reliability_index" in df.columns else (lambda s: 0),
            "downtime_hours": "mean" if "downtime_hours" in df.columns else (lambda s: 0)
        }).reset_index()

        if grouped.empty:
            return {"ai_summary": "Dataset is empty — no records to summarize."}

        # Prepare summarized dataset for AI
        sample = grouped.head(10).to_dict(orient="records")

        prompt = f"""
You are an expert energy analyst. Using the JSON dataset below, write a concise 4-sentence executive summary for energy administrators.
Highlight:
1️⃣ Top cities by generation.
2️⃣ Cities with high renewable share.
3️⃣ Any unusual carbon or reliability metrics.
4️⃣ One actionable operational recommendation.

Dataset:
{json.dumps(sample, indent=2)}
"""

        # Try Gemini first
        try:
            ai_text = _safe_generate_with_gemini(prompt)
            return {"ai_summary": ai_text}
        except Exception as e:
            print("❌ Gemini (GET) Summary Error:", e)

        # --- Fallback deterministic summary ---
        top = grouped.sort_values("energy_generated_mwh", ascending=False).iloc[0]
        best_renew = None
        if "renewable_share_percent" in grouped.columns:
            best_renew = grouped.sort_values("renewable_share_percent", ascending=False).iloc[0]
        avg_carbon = grouped["carbon_emissions_kgco2"].mean() if "carbon_emissions_kgco2" in grouped.columns else None

        text = f"{top[city_col]} leads in generation with {float(top['energy_generated_mwh']):.1f} MWh total. "
        if best_renew is not None:
            text += f"{best_renew[city_col]} shows the highest renewable share (~{float(best_renew['renewable_share_percent']):.1f}%). "
        if avg_carbon is not None:
            text += f"Average carbon intensity across cities is around {float(avg_carbon):.1f} kgCO₂. "
        text += "Recommendation: prioritize grid balancing and schedule maintenance for high-downtime areas."

        return {"ai_summary": text}

    except Exception as e:
        print("❌ AI Summary Error:", e)
        raise HTTPException(status_code=500, detail=str(e))
