import { useState } from "react";
import { Panel, State, Table, Select, fmt } from "../components/Common";
import { api } from "../services/api";
const fields = [
  ["demand", "Demand change", -100, 200],
  ["renewables", "Extra renewable output", 0, 200],
  ["loss_reduction", "Relative loss reduction"],
  ["solar", "Demand met by new solar"],
  ["household_share", "Assumed household share"],
  ["efficiency", "Household savings"],
];
export default function Simulator({ filters, scope, meta }) {
  const [state, set] = useState({ demand: 20 }),
    [data, result] = useState(),
    [error, fail] = useState(""),
    [busy, toggle] = useState(false);
  function update(k, v) {
    set({ ...state, [k]: v });
    result(null);
  }
  async function submit(e) {
    e.preventDefault();
    toggle(true);
    fail("");
    try {
      result(await api("/simulate" + scope, { method: "POST", body: state }));
    } catch (e) {
      fail(e.message);
    } finally {
      toggle(false);
    }
  }
  return (
    <>
      <Panel title="What-if model" action={<small>Simulated estimates</small>}>
        <form onSubmit={submit} className="stack">
          <div className="grid3">
            {fields.map(([k, label, min = 0, max = 100]) => (
              <label key={k}>
                {label} · {state[k] || 0}%
                <input
                  disabled={busy}
                  type="range"
                  min={min}
                  max={max}
                  value={state[k] || 0}
                  onChange={(e) => update(k, +e.target.value)}
                />
              </label>
            ))}
            <Select
              label="Station outage"
              value={state.outage || ""}
              disabled={busy}
              onChange={(v) => update("outage", v)}
              items={[
                ["", "No outage"],
                ...meta.stations
                  .filter(
                    (x) =>
                      (!filters.city || x.city === filters.city) &&
                      (!filters.station || x.station_id === filters.station),
                  )
                  .map((x) => x.station_id),
              ]}
            />
            {[
              ["cost", "Assumed INR / MWh"],
              ["factor", "Assumed kg CO₂ / MWh"],
            ].map(([k, name]) => (
              <label key={k}>
                {name}
                <input
                  disabled={busy}
                  type="number"
                  required
                  min="0"
                  step="any"
                  onChange={(e) => update(k, +e.target.value)}
                />
              </label>
            ))}
          </div>
          <p>
            Supply is generation after recorded losses, plus new solar and
            incremental renewable output. Outages remove station supply while
            demand remains. Estimated costs and emissions use demand after new
            clean supply at your factors, including imported power. Additional
            generation costs are excluded.
          </p>
          <button className="primary" disabled={busy}>
            Run scenario
          </button>
        </form>
      </Panel>
      <State error={error} loading={busy} />
      {data && (
        <Panel title="Estimated impact">
          <p>
            Valid renewable rows · {data.valid}/{data.rows}. Household share is
            an assumption because profiles have no city link.
          </p>
          <div className="my-4">
            <h3>Planning recommendation</h3>
            {data.after.balance_mwh < 0 ? (
              <p>
                The scenario leaves a {fmt(-data.after.balance_mwh)} MWh
                deficit. Compare demand response or additional supply covering{" "}
                {data.after.demand_mwh
                  ? fmt((-100 * data.after.balance_mwh) / data.after.demand_mwh)
                  : 0}
                % of modelled demand. Check peak capacity separately.
              </p>
            ) : (
              <p>
                Supply exceeds or matches demand by{" "}
                {fmt(data.after.balance_mwh)} MWh. Check hourly peaks and
                storage limits before counting this energy as available for
                export.
              </p>
            )}
            {state.efficiency > 0 && !state.household_share && (
              <p>
                Set a household share above zero to include efficiency changes.
              </p>
            )}
          </div>
          <Table
            rows={Object.keys(data.before).map((k) => ({ k }))}
            columns={[
              ["Measure", (r) => r.k.replaceAll("_", " ")],
              ...["before", "after", "delta"].map((name) => [
                name,
                (r) => fmt(data[name][r.k]),
              ]),
            ]}
          />
        </Panel>
      )}
    </>
  );
}
