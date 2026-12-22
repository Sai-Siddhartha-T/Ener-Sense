import { useState } from "react";
import { useData, query } from "../services/api";
import {
  Panel,
  State,
  Table,
  Kpis,
  ren,
  co2,
  share,
  fmt,
} from "../components/Common";
import Trend from "../components/Charts/Trend";
export default function Sustainability({ filters }) {
  const [factor, set] = useState("");
  const res = useData("/sustainability" + query({ ...filters, factor }));
  const d = res.data,
    s = d?.summary;
  return (
    <>
      <Panel title="Avoided emissions scenario">
        <label>
          Assumed displaced kg CO₂ per MWh
          <input
            type="number"
            step="any"
            placeholder="Enter your own factor"
            min="0"
            max="5000"
            value={factor}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <p>
          User assumption × matched renewable MWh. No default emissions factor.
          Estimated reduction in kg CO₂ · {fmt(d?.avoided_kg)}
        </p>
      </Panel>
      {s ? (
        <>
          <Kpis
            items={[
              ["Recorded carbon", s[co2], "kg CO₂"],
              ["Carbon intensity", s.kg_per_mwh, "kg / MWh"],
              ["Renewable generation", s[ren], "MWh"],
              ["Renewable share", s[share], "%"],
            ]}
          />
          <p>
            Partial coverage · Carbon {s.carbon_rows}/{s.rows} · Renewable{" "}
            {s.renewable_rows}/{s.rows}. Negative carbon readings and excess
            renewable generation excluded. Comparisons can reflect different
            coverage.
          </p>
          <div className="grid2">
            <Panel title="Carbon by period">
              <Trend
                rows={d.timeline}
                fields={[[co2, "kg CO₂", "#ffb75c"]]}
                bars
              />
            </Panel>
            <Panel title="Renewable generation">
              <Trend
                rows={d.cities}
                fields={[[ren, "MWh", "#32d69a"]]}
                axis="city"
                bars
              />
            </Panel>
          </div>
          <Panel title="Environmental indicators">
            <Table
              rows={d.cities}
              columns={[
                ["City", "city"],
                ["Carbon kg", co2],
                ["Carbon rows", "carbon_rows"],
                ["kg / MWh", (r) => fmt(r.kg_per_mwh, 5)],
                ["Renewable %", share],
                ["Renewable rows", "renewable_rows"],
                ["Readings", "rows"],
              ]}
            />
          </Panel>
        </>
      ) : (
        <State {...res} />
      )}
    </>
  );
}
