import {
  Zap,
  Plug,
  Leaf,
  Activity,
  Cloud,
  TriangleAlert,
  Factory,
  ShieldCheck,
  ArrowUpRight,
} from "lucide-react";
import { Link } from "react-router-dom";
import { lazy, Suspense } from "react";
import {
  Panel,
  State,
  Kpis,
  Boundary,
  gen,
  use,
  ren,
  share,
  co2,
  fmt,
} from "../components/Common";
import Trend from "../components/Charts/Trend";
import { useData, query } from "../services/api";
const Twin = lazy(() => import("../components/Twin"));
const go = (path) => (
  <Link to={"/" + path} title={"Open " + path}>
    <ArrowUpRight />
  </Link>
);
export default function DashboardHome(props) {
  const { scope, alerts, filters } = props;
  const res = useData("/analytics" + scope),
    ops = useData("/maintenance" + scope),
    forecast = useData("/forecast" + query({ ...filters, horizon: 7 }));
  if (!res.data) return <State {...res} />;
  const { summary: s, timeline, cities } = res.data;
  const result = forecast.data?.results[0];
  return (
    <>
      <Kpis
        items={[
          ["Energy generated", s[gen], "MWh", Zap, "var(--blue)"],
          ["Energy consumed", s[use], "MWh", Plug, "var(--cyan)"],
          [
            "Renewable share",
            s[share],
            "%",
            Leaf,
            "var(--green)",
            s.renewable_rows + " of " + s.rows + " readings",
          ],
          ["Peak load", s.peak_load_mw, "MW", Activity, "var(--amber)"],
        ]}
      />
      <div className="grid2">
        <Panel title="Generation & demand" action={<small>Daily · MWh</small>}>
          <Trend rows={timeline} height={292} />
        </Panel>
        <Boundary>
          <Suspense fallback={<State loading />}>
            <Twin data={res.data} {...props} />
          </Suspense>
        </Boundary>
      </div>
      <Kpis
        items={[
          [
            "Carbon recorded",
            s[co2],
            "kg CO₂",
            Cloud,
            "var(--green)",
            s.carbon_rows + " of " + s.rows + " readings",
          ],
          [
            "Active anomalies",
            alerts.data?.active,
            "flags",
            TriangleAlert,
            "var(--amber)",
          ],
          [
            "Operational stations",
            s.operational,
            "of " + res.data.stations.length,
            Factory,
            "var(--cyan)",
            "Based on last recorded status",
          ],
          [
            "Mean reliability",
            s.reliability == null ? null : s.reliability * 100,
            "%",
            ShieldCheck,
          ],
        ]}
      />
      <div className="grid2">
        <Panel title="Demand outlook" action={go("forecasting")}>
          <State {...forecast} error={forecast.error || result?.unavailable}>
            <p>ARIMA · Next seven days after selection · MWh</p>
            <Trend
              rows={result?.future}
              fields={[["predicted", "Estimated demand", "#9285ff"]]}
            />
          </State>
        </Panel>
        <Panel title="Energy by city" action={go("analytics")}>
          <Trend rows={cities} axis="city" bars />
        </Panel>
        <Panel title="Generation mix" action={go("sustainability")}>
          <Trend
            rows={timeline}
            fields={[
              [ren, "Renewable", "#32d69a"],
              ["nonrenewable_mwh", "Other", "#7797ea"],
            ]}
            bars
          />
          <p>Only matched readings in MWh. Carbon trend below in kg CO₂.</p>
          <Trend
            rows={timeline}
            height={150}
            fields={[[co2, "Emissions", "#ffbd68"]]}
            bars
          />
        </Panel>
        <div className="stack">
          <Panel title="Anomaly timeline" action={go("anomalies")}>
            <State {...alerts}>
              <Trend
                rows={alerts.data?.timeline}
                bars
                height={150}
                fields={[["count", "Flagged readings", "#ffb454"]]}
              />
            </State>
          </Panel>
          <Panel title="Maintenance" action={go("maintenance")}>
            <State {...ops}>
              <p>
                {fmt(ops.data?.summary.overdue)} stations past recorded service
                dates
              </p>
              {ops.data?.records.slice(0, 3).map((x) => (
                <div className="row py-2" key={x.station}>
                  {x.station} · {x.city}
                  <p>
                    {x.status} · {fmt(x.downtime_hours)} h downtime
                  </p>
                </div>
              ))}
            </State>
          </Panel>
        </div>
      </div>
      <Link to="/quality">
        Inspect source coverage and exclusions <ArrowUpRight />
      </Link>
    </>
  );
}
