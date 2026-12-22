# EnerSense implementation ledger

1. Audited the 58 tracked files by inventory, dependencies, routes and references, inspected both CSV schemas and reviewed the forecast paths. Backend venv has Python 3.13, pandas 2.3.3, FastAPI 0.118.2, statsmodels 0.14.5, XGBoost 3.0.5, Prophet 1.1.7 and TensorFlow 2.20. React 19 is built by CRA. The current Jest setup cannot resolve the router. Baseline build succeeds with a 1.57 MB compressed bundle.
2. Verified via TestClient — consolidate routes, remove the dormant synthetic general endpoints, restore maintenance contract, isolate AI, centralize filtering. Two forecast routes compete. Maintenance uses a different handler than its client expects. The report button has no handler.
3. Implemented — validate sources, unify aggregation, backtest all models and persist artifacts. Old code compares different dates, includes the target in rolling features and has an unreachable Prophet branch. No model scores will be carried forward.
4. Implemented — PostgreSQL, migrations, session auth, RBAC.
5. Implemented — events, operations, sustainability and report services.
6. Pending — accessible React shell, route splitting, filters and design system.
7. Pending — connect dashboards, reports and map.
8. Pending — interactive illustrative smart city and fallback.
9. Pending — grounded Gemini tools and deterministic answers.
10. Pending — household profiles and scenario analysis.
11. Pending — API, component, browser, performance and access checks.
12. Verified via TestClient — verify clean setup and document deployment.

## Audit findings

The station/date key spans May 1–30 2023, 20 stations across 10 cities with 30 readings each. No exact duplicates or missing fields. All statuses are Standby and all grid connection flags are No. The two renewable fields disagree and 269 readings exceed generation. Negative carbon values lack a documented net accounting convention. Do not infer live operation, location of individual assets or failure labels. Household data has 650 distinct bills across 93 profiles, January–July 2023. The 93 empty next-month labels are unavailable observations. Never use this column as an input.

## Verification through phase 4

One registered forecast GET. Maintenance returns two distinct Delhi stations. No remote model lookup on startup. Run python -m app.data_loader from backend for the complete JSON audit with source line numbers. No input CSV changed. First usable key wins. Invalid optional fields become null, required omissions quarantine a row. Of 600 readings, 331 allow renewable calculations and 45 allow nonnegative emissions. Carbon intensity and renewable share both restrict denominators to matched readings. Source percentages disagree beyond rounding in all rows. Household appliance totals differ by over 1 kWh on 491 bills.

python -m app.forecasts retrains both daily fleet targets. Three expanding origins with disjoint three-day validation blocks on May 22–30. Demand MAE in MWh was 14.86 last, 10.38 mean, 10.18 ARIMA, 11.28 Prophet, 7.92 XGBoost, 10.47 LSTM. Generation MAE was 25.20, 23.87, 25.46, 31.44, 29.61, 23.88 respectively. The requested future horizon is independent from those short tests. LSTM is exploratory at this sample size. No weekly or monthly score from this dataset. Pipelines require 12 complete periods and 24 for LSTM. Predictions beyond the data are estimates.

PostgreSQL 17 private cluster migrated and ingested, 600 readings confirmed. Alembic check clean. Seven tests passed with isolated SQLite including RBAC and session logout. Pending integration of new modules and browser verification.

Phase 5 checks: 16 pytest cases passed including CRUD, matched alert keys, six report types in three formats and configurable displacement. No source cost or failure labels. Health uses mean reliability below 0.8 as a review threshold. Detectors use station history, not fleet averages. Isolation Forest uses a 5% screening rate.
Phase 6 shell and filters implemented. Two Vitest checks passed. Vite replaces CRA due to router resolution failures and the need for native Vitest and lazy module imports.
Phases 7–10 implemented. Coverage-aware dashboard modules, GeoNames city points, illustrative instanced city, assistant routing, household profile and scenario calculations. Production build passed. Gemini rejected the configured 2.5 Flash with HTTP 404, then routed a live test question through gemini-flash-lite-latest. Only questions go to the provider. Nineteen backend tests passed including simulation, consumer isolation, mock provider and offline routing. Browser verification pending.
