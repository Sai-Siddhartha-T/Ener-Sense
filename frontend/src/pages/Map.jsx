import { useState } from "react";
import { feature } from "topojson-client";
import { geoMercator, geoPath } from "d3-geo";
import atlas from "world-atlas/countries-50m.json";
import { useData } from "../services/api";
import {
  Select,
  Panel,
  State,
  gen,
  use,
  share,
  fmt,
  Kpis,
} from "../components/Common";
const coords = {
  Pune: [73.85535, 18.51957],
  Chennai: [80.27847, 13.08784],
  Lucknow: [80.92313, 26.83928],
  Jaipur: [75.78781, 26.91962],
  Hyderabad: [78.45636, 17.38405],
  Delhi: [77.23149, 28.65195],
  Kolkata: [88.36304, 22.56263],
  Mumbai: [72.88261, 19.07283],
  Bangalore: [77.59369, 12.97194],
  Ahmedabad: [72.58727, 23.02579],
};
const india = feature(
  atlas,
  atlas.objects.countries.geometries.find((x) => x.id === "356"),
);
const project = geoMercator().fitExtent(
  [
    [35, 16],
    [570, 510],
  ],
  india,
);
const outline = geoPath(project)(india);
export default function Atlas({ scope }) {
  const res = useData("/analytics" + scope),
    [city, set] = useState("");
  const cities = res.data?.cities;
  const item = cities?.find((c) => c.city === city) || cities?.[0];
  const flags = useData(
    item ? "/anomalies" + scope + (scope ? "&" : "?") + "limit=250" : null,
  );
  if (!item) return <State {...res} />;
  const events = flags.data?.details.filter((x) => x.city === item.city);
  return (
    <div className="split">
      <Panel
        title="Consumption across India"
        action={<small>City centroids</small>}
      >
        <svg viewBox="0 0 600 525" style={{ width: "100%", maxHeight: 580 }}>
          <path d={outline} fill="#193352" stroke="#4177a5" />
          {cities.map((r) => {
            if (!coords[r.city]) return null;
            const [x, y] = project(coords[r.city]),
              selected = r.city === item.city;
            const left = [
              "Mumbai",
              "Jaipur",
              "Ahmedabad",
              "Bangalore",
            ].includes(r.city);
            return (
              <g
                key={r.city}
                transform={`translate(${x},${y})`}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter") set(r.city);
                }}
                onClick={() => set(r.city)}
                style={{ cursor: "pointer" }}
              >
                <title>{r.city + " · " + fmt(r[use]) + " MWh"}</title>
                <circle
                  r={
                    6 +
                    10 *
                      Math.sqrt(
                        r[use] / (Math.max(...cities.map((c) => c[use])) || 1),
                      )
                  }
                  fill={selected ? "#42ecd5" : "#478eff"}
                  opacity=".45"
                />
                <circle r="5" fill={selected ? "#42ecd5" : "#99caff"} />
                <text
                  x={left ? -13 : 13}
                  y={r.city === "Pune" ? 13 : 4}
                  fill="white"
                  textAnchor={left ? "end" : "start"}
                  fontSize="15"
                >
                  {r.city}
                </text>
              </g>
            );
          })}
        </svg>
        <p>
          Marker size reflects relative demand. Illustrative boundaries from
          Natural Earth. Station coordinates unavailable.
        </p>
        <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">
          GeoNames · CC BY 4.0
        </a>
      </Panel>
      <div className="stack">
        <Panel title={item.city}>
          <Select
            label="Inspect city"
            value={item.city}
            onChange={set}
            items={cities.map((c) => c.city)}
          />
          <div className="mt-5 stack">
            {[
              ["Demand", use, "MWh"],
              ["Generation", gen, "MWh"],
              ["Renewable share", share, "%"],
              ["Carbon intensity", "kg_per_mwh", "kg / MWh"],
            ].map(([label, k, u]) => (
              <div className="row" key={k}>
                {label}
                <b>
                  {fmt(item[k], 4)} {item[k] != null && u}
                </b>
              </div>
            ))}
          </div>
          <p className="my-4">
            Matched rows · Renewable {item.renewable_rows}/{item.rows} · Carbon{" "}
            {item.carbon_rows}/{item.rows}
          </p>
          <State {...flags} />
          {events && (
            <p>
              {events.length} flags · Highest severity{" "}
              {events[0]?.severity || "None"}
            </p>
          )}
        </Panel>
      </div>
    </div>
  );
}
