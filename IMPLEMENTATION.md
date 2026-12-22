# EnerSense implementation and verification

## Delivery ledger

| Phase | Implementation | Evidence |
| --- | --- | --- |
| 1. Repository audit | Inspected the 58-file baseline, React routes, FastAPI registrations, dependency versions and both CSV schemas. | Baseline CRA build succeeded with a 1.57 MB compressed entry. Jest could not import the router. The maintenance AI request returned 404. |
| 2. API repairs | Removed inactive fabricated endpoints, consolidated forecasting and maintenance routes and removed startup Gemini discovery. | Route test confirms one forecast handler, two distinct Delhi stations, working maintenance insights and 30 aggregated daily points. |
| 3. Data and models | Audited loader, matched denominators, strict dates, rolling validation and artifact caching. | Calendar, non-imputation, zero handling, duplicate and date alignment tests. Six trained methods verified in a fresh environment. |
| 4. Persistence and access | PostgreSQL 17, Alembic, SQLAlchemy, five roles, password hashing and server-side sessions. | Alembic check found no drift. Login, logout, access and household isolation tests passed. |
| 5. Domain services | Alerts, work orders, sustainability, six report categories and three output formats. | Tests exercised 18 export combinations, acknowledgement, CRUD and displacement calculations. |
| 6. Client shell | React 19, Tailwind, responsive navigation, role-aware pages, search, filters and motion. Vite replaces CRA to resolve the old test tooling conflict and support route splitting. | Vitest passed two checks on navigation and URL construction. |
| 7. Views | Dashboard, analytics, forecasts, event review, calendar, sustainability, map, audit and reports. | Playwright navigated each page on desktop, tablet and mobile. The map uses city centroids only. |
| 8. Digital twin | Instanced geometry, turbines, solar arrays, station labels, animated arcs, orbital controls and fallback. Rendering pauses offscreen. | Desktop test selected Delhi, inspected DE_S1 and switched to 2D. Separate reduced-motion test disabled WebGL and selected AH_S1. |
| 9. Assistant | Gemini routes a question to a constrained local calculation. Rules handle provider failure. | Original gemini-2.5-flash selection returned HTTP 404. Flash Lite retry returned HTTP 200 and routed a demand query. Local and mocked responses tested separately. |
| 10. Households and scenarios | Bill-led profiles, appliance estimates, tariff costs, demand projections, supply constraints, scenario deltas and planning guidance. | Tests isolated consumer profiles, simulated demand and station outages, switched profiles and ran a browser scenario. |
| 11. QA | Fixed the original test setup, station label cleanup, responsive header and dependency advisories. | 24 pytest cases, 2 Vitest cases and 4 Playwright tests passed. npm audit reported zero vulnerabilities. No browser page errors on final workspace runs. |
| 12. Setup and release | [Setup and deployment guide](README.md), environment example, reproducible local cluster and migration. | Fresh pip installation passed pip check and pytest. Fresh npm ci passed Vitest and Vite build. Separate empty SQLite migration, ingestion, account and authenticated data checks passed. Production frontend tested against the local PostgreSQL-backed server. |

## Data quality report

The original files are unchanged. The Data quality page and `python -m app.data_loader` expose metadata, ranges, counts and source lines for excluded fields.

| Dataset | Findings | Treatment |
| --- | --- | --- |
| Grid | 600 unique station days, 26 columns, May 1–30 2023, 10 cities with 2 stations each, no missing fields | All records retained. Sum generation and demand by calendar date before calculating trends. |
| Renewable | 269 rows exceed generation. All 600 reported percentages disagree with generation and renewable MWh beyond a 0.02 MWh rounding tolerance. | No source documentation resolves the conflict. Exclude invalid renewable readings. 22,296.27 renewable MWh on 24,419.59 matched MWh gives 91.30% across 331 rows only. |
| Carbon | 555 negative values without a net-removals convention | Only 45 nonnegative readings contribute 41.42 kg CO₂. This cannot establish total fleet emissions. |
| Operations | All 20 stations report Standby and no grid connection despite recorded generation. All have the same recorded service dates. | Preserve the status independently of generation. Schedules are historical and should be confirmed. No verified failure labels or cost data. |
| Household | 650 distinct bills, 35 fields, January–July 2023. 92 profiles have seven bills, one has six. | 93 empty next-period labels remain unknown. 491 appliance totals differ from observed usage by more than one kWh. Display appliance observations independently. |

Across the grid, generation totals 42,653.10 MWh and demand totals 37,849.96 MWh. Mean transmission loss is 4.995%, downtime sums to 583.21 station hours and mean reliability is 0.7992. The 96 distinct flagged readings are screening results. They neither establish fraud nor measure lost energy.

## Historical validation

Three expanding training windows end on May 21, 24 and 27. Each forecasts the next three dates. May 22–30 contributes nine matched observations per target. Training for the forward projection then uses all 30 days. Results are exploratory and refer to the supplied fleet snapshot.

| Method | Demand MAE, MWh | Generation MAE, MWh |
| --- | ---: | ---: |
| Last observation | 14.86 | 25.20 |
| Historical mean | 10.38 | 23.87 |
| ARIMA | 10.18 | 25.46 |
| Prophet | 11.28 | 31.44 |
| XGBoost | 7.92 | 29.61 |
| LSTM | 10.47 | 23.88 |

Weekly and monthly resampling were checked with calendar test fixtures. The current archive cannot support those forecasts. Data quality prevents complete fleet carbon and renewable-share forecast evaluation. Gather longer histories and verified station metadata before relying on these estimates for operational planning.

## Release notes

The production build warns about the size of lazy Plotly, WebGL and atlas bundles. The clean Python environment reports an upstream Starlette/AnyIO deprecation warning. A signed-out browser receives an expected 401 during its initial session check. Automated browser tests use Chrome at 1440×1020, 768×1024 and 390×844. Hardware performance on other GPUs has not been benchmarked. Public deployment and live instrumentation are outside this local release.
