# EnerSense

EnerSense explores historical station readings and household bills. It supports forecasts, anomaly review, work orders, reports and what-if calculations. It has no live telemetry or grid control. The two archives have no shared household-to-city identifier.

## Start locally

Tested on Windows with 64-bit Python 3.13, Node 25, npm, PostgreSQL 17 and Chrome. Use a Node version supported by Vite 7. Allow several GB for TensorFlow, the Python environment and npm modules. Run the commands in PowerShell from the repository root.

```powershell
Set-Location backend
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python local_postgres.py
python -m alembic upgrade head
python -m app.db
python -m app.auth analyst1 Administrator
$env:SECURE_COOKIE="0"
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Use a new username and a unique 12–128 character password when prompted. Create accounts only once. Subsequent local starts require the virtual environment, the cluster, the HTTP cookie setting and Uvicorn. The optional install_backend.sh script handles Python dependencies only.

The local helper creates a password-protected loopback cluster on 55439 in backend/.runtime/postgres. It reads executables from PATH or PG_BIN, defaulting to the Windows PostgreSQL 17 directory. Run it again to restart the same cluster. To stop the local cluster after stopping the API, run `pg_ctl -D .runtime/postgres stop` from backend with the PostgreSQL bin directory on PATH. An externally provisioned PostgreSQL database can instead be selected through DATABASE_URL before migration and ingestion. Explicit environment variables take priority over backend/.env and .runtime/database.env. Without either database setting, a development SQLite file is used.

In another terminal from the repository root run

```powershell
Set-Location frontend
npm ci
npm start
```

Open [EnerSense](http://127.0.0.1:3000). For a local production preview use `npm run build` then `npm run preview` in place of npm start. The frontend proxies /api to port 8000. FastAPI exposes [interactive API documentation](http://127.0.0.1:8000/docs).

## Permissions

| Account | Access |
| --- | --- |
| Administrator | All views, work orders, alerts and household profiles |
| Energy Analyst | Shared grid views, alerts, forecasts, simulator and reports. Read-only work orders |
| Station Operator | Grid views and work-order editing |
| Maintenance Engineer | Grid views and work-order editing |
| Consumer | Assigned household and household assistant only |

Google OAuth login and sign-up use a Google Identity Services ID token verified by the backend against GOOGLE_CLIENT_ID. Create a Google Cloud OAuth client of type Web application, add the exact local origins to its authorized JavaScript origins, put its client ID in backend/.env as GOOGLE_CLIENT_ID and frontend/.env.local as VITE_GOOGLE_CLIENT_ID, then restart both servers. Do not put the client secret in the browser. Local HTTP sets a non-secure cookie automatically; HTTPS sets Secure. New Google accounts default to Consumer. Provision staff roles with `python -m app.auth staff1 "Station Operator"` or `python -m app.auth analyst1 "Energy Analyst"` before those people first sign in using the matching Google email. Create a consumer profile link with `python -m app.auth home1 Consumer --household U0001`. Sessions expire after eight hours.

## Data and calculations

Run `python -m app.data_loader` from backend for a JSON report including source hashes, raw column types, distributions, accepted counts and line-level exclusions. See [the implementation ledger](IMPLEMENTATION.md) for the actual audit and evaluation results.

* CSV files remain the source for the cached historical grid analysis. The ingest command upserts normalized readings and sustainability fields, imports bills, seeds versioned flags, and creates initial work orders once per station. Operational changes persist in SQL. Rerun ingestion and restart the API after changing a source. Removal of old database records is deliberately separate from ingestion.
* Daily totals sum stations. Weekly and monthly analytics label period ends and can contain partial boundary periods. Forecasts reject incomplete coverage and discard partial calendar periods. Peak load is the largest recorded station peak. Reliability, transmission loss and load factor are arithmetic means. The consumption-to-generation ratio is descriptive and cannot identify technical losses.
* Share uses renewable MWh divided by generation on the same eligible rows. Excess renewable values and negative emissions are excluded only from the corresponding metrics. Carbon intensity uses kg CO₂ per matched MWh. An empty group is unavailable. No replacement values are imputed. The optional avoided-emissions estimate multiplies matched renewable MWh by a user-specified displacement factor in kg CO₂/MWh. No external default factor is assumed.
* Detectors compare historical consumption within each station. Z-score and trailing seven-reading residual screening use 2.5 standard deviations. Local Outlier Factor uses up to ten neighbors. Isolation Forest uses a 5% screening fraction. Reference ranges show mean plus or minus 2.5 standard deviations, trailing for residual flags. Severity counts agreeing detectors, with high starting at three. Flags are review candidates. The maintenance review rule is mean reliability below 0.8. No failure labels or work-order costs were supplied.
* Household forecasts average the latest three available bills. Appliance values and solar installation are reported fields that can vary by period. EV costs multiply reported usage by tariff. Appliance savings use an explicit 10% reduction assumption. No measured solar production is available.
* The simulator accepts the user's cost per MWh and kg CO₂ per MWh. It removes outage generation, scales losses, adds renewable output on eligible rows, and applies household savings to the assumed household fraction. Solar offsets a specified share of demand. Cost and emissions apply to remaining demand including imports. This excludes capital expenditure, storage and dispatch constraints.
* Map centroids come from [GeoNames](https://www.geonames.org/) via geonamescache, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Bengaluru maps to Bangalore. Boundaries come from Natural Earth via world-atlas. The WebGL city, turbine and solar geometry illustrate the system. Station positions and particle paths are schematic. Click a label to inspect station data, drag to orbit, scroll to zoom or choose 2D.

## Model lifecycle

Run `python -m app.forecasts` from backend to refresh fleet demand and generation models before serving requests. Other selections train on first use. The joblib artifact and up to 31 projected periods are cached by series, frequency, model and pipeline version. Repeated requests reuse projected results. Bump VERSION when changing training behavior. Keep MODEL_DIR private and writable. Run one training worker per cache. The first neural forecast can take a minute.

Three expanding training windows produce disjoint validation blocks of up to three periods each. Metrics compare identical dates. MAPE omits zero actuals and is unavailable when all are zero. Lowest held-out MAE determines the comparison recommendation. Final fitting uses all eligible history. Only ARIMA provides model-based 95% intervals. These short-window scores cannot validate a month-long forecast.

## Validation and release

From backend run `python -m pip check`, `python -m pytest -q` and `python -m alembic check`. Tests isolate their database and models in a temporary directory. From frontend run `npm test`, `npm audit`, `npm run build`. With both services running, set TEST_USER and TEST_PASSWORD to your local test credentials and run `npm run e2e`. Chrome is the default Playwright channel. TEST_URL overrides the origin. If no test username is configured the suite reads the local-only backend/.runtime/access.json fixture when available.

For deployment, use a dedicated PostgreSQL database and least-privilege application user, migrate before startup, ingest the approved archive and pretrain. Serve frontend/dist with SPA history fallback over HTTPS and reverse proxy /api to Uvicorn. Set SECURE_COOKIE=1 and ALLOWED_ORIGINS to exact HTTPS origins separated by commas. Configure API_PROXY for local Vite or VITE_API_BASE at build time for a separate API origin. Keep secrets, model files, source datasets and database backups outside the public web root. Monitor HTTP failures and training latency via server logs. Add shared rate limiting at the ingress before scaling beyond a single worker.

Gemini is optional. Set GEMINI_API_KEY only on the server and select GEMINI_MODEL. The provider receives question text to choose an allowed tool. The backend calculates answers from scoped records. Unknown requests receive a capability prompt. A 404 on the original 2.5 Flash selection triggers one Flash Lite retry. Unavailable providers use local keyword routing. Do not include personal details in questions.
