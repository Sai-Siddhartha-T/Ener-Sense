import logging
import os
import time

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import auth, reports
from app.api import ai_summary, household, maintenance, routes
from app.routes import analytics, anomaly, forecast

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("enersense")
app = FastAPI(title="EnerSense API", version="3.0")
origins = os.getenv(
    "ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
).split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "PUT"],
    allow_headers=["Content-Type"],
)


@app.middleware("http")
async def monitor(request: Request, call_next):
    start = time.perf_counter()
    if (
        request.method not in ("GET", "HEAD", "OPTIONS")
        and request.headers.get("origin")
        and request.headers["origin"] not in origins
    ):
        return JSONResponse({"detail": "Origin not allowed"}, 403)
    try:
        response = await call_next(request)
    except Exception:
        log.exception("Unhandled request error at %s", request.url.path)
        return JSONResponse({"detail": "Service error. Check server logs."}, 500)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    log.info(
        "%s %s %s %.0fms",
        request.method,
        request.url.path,
        response.status_code,
        1000 * (time.perf_counter() - start),
    )
    return response


@app.get("/")
def root():
    return {"service": "EnerSense"}


app.include_router(auth.router, prefix="/api")
# Public read-only data views keep the local demo usable without an account.
# Routes that change data retain their own staff/operations dependencies.
for module in (routes, analytics, forecast, anomaly, reports):
    app.include_router(module.router, prefix="/api")
app.include_router(maintenance.router, prefix="/api")


app.include_router(ai_summary.router, prefix="/api")
app.include_router(household.router, prefix="/api")
