import { useState, useEffect, useRef } from "react";
import {
  State,
  Panel,
  Table,
  Select,
  gen,
  use,
  ren,
  share,
} from "../components/Common";
import { query, useData } from "../services/api";
import Trend from "../components/Charts/Trend";
function Plot({ rows }) {
  const ref = useRef(),
    [error, set] = useState("");
  useEffect(() => {
    const node = ref.current;
    let stale = false,
      plot;
    import("plotly.js-basic-dist")
      .then(({ default: P }) => {
        if (stale) return;
        plot = P;
        return P.newPlot(
          node,
          [
            [gen, "Generation", "#4b94ff"],
            [use, "Demand", "#2cd8ec"],
            [ren, "Renewable (partial)", "#32d69a"],
          ].map(([key, name, color]) => ({
            type: "bar",
            name,
            x: rows.map((r) => r.city),
            y: rows.map((r) => r[key]),
            marker: { color },
          })),
          {
            paper_bgcolor: "transparent",
            plot_bgcolor: "transparent",
            font: { color: "#a5b7ce" },
            margin: { l: 50, t: 30, b: 65, r: 10 },
            legend: { orientation: "h", y: 1.25 },
            yaxis: { gridcolor: "#293753" },
            height: 360,
          },
          { responsive: true, displaylogo: false },
        );
      })
      .catch((e) => set(e.message));
    return () => {
      stale = true;
      plot?.purge(node);
    };
  }, [rows]);
  return (
    <>
      <State error={error} />
      <div ref={ref} />
    </>
  );
}
export default function EnergyAnalytics({ filters }) {
  const [frequency, set] = useState("Daily");
  const res = useData("/analytics" + query({ ...filters, frequency }));
  if (!res.data) return <State {...res} />;
  const { cities, stations, timeline } = res.data;
  const priority = stations
    .filter((x) => x.loss_percent != null)
    .sort((a, b) => b.loss_percent - a.loss_percent)[0];
  const cols = [
    ["Generated MWh", gen],
    ["Demand MWh", use],
    ["Renewable %", share],
    ["Loss %", "loss_percent"],
    ["Peak MW", "peak_load_mw"],
    ["Load factor", "load_factor"],
    ["Used / generated %", "consumed_percent"],
    ["Valid renewable", "renewable_rows"],
    ["Rows", "rows"],
  ];
  return (
    <>
      <Panel
        title="Energy trends · MWh"
        action={
          <Select
            label="Resolution"
            items={["Daily", "Weekly", "Monthly"]}
            value={frequency}
            onChange={set}
          />
        }
      >
        <Trend rows={timeline} />
        <p>Calendar period ends. Boundary periods may be partial.</p>
      </Panel>
      <Panel title="City comparison · MWh">
        <Plot rows={cities} />
        <Table rows={cities} columns={[["City", "city"], ...cols]} />
      </Panel>
      <Panel title="Power stations">
        {priority && (
          <p>
            Review {priority.station_id} first for transmission losses. Its mean
            recorded loss is {priority.loss_percent.toFixed(2)}%, the highest in
            this selection. Verify meter alignment before modelling a loss
            reduction.
          </p>
        )}
        <Table rows={stations} columns={[["Station", "station_id"], ...cols]} />
      </Panel>
    </>
  );
}
