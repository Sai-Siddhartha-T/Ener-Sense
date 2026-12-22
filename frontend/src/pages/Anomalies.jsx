import { useState } from "react";
import { useData, api, query } from "../services/api";
import { Kpis, State, Panel, Select, fmt } from "../components/Common";
import Trend from "../components/Charts/Trend";
export default function Anomalies({ filters, version, refresh }) {
  const [offset, page] = useState(0),
    [error, set] = useState("");
  const res = useData(
    "/anomalies" + query({ ...filters, offset, limit: 10 }),
    version,
  );
  async function update(id, status) {
    try {
      await api("/anomalies/" + id, { method: "PATCH", body: { status } });
      refresh();
    } catch (e) {
      set(e.message);
    }
  }
  if (!res.data) return <State {...res} />;
  const { total, active, details, counts, timeline } = res.data;
  return (
    <>
      <Kpis items={Object.entries(counts).map(([k, v]) => [k, v, "flags"])} />
      <Panel title={active + " unresolved · " + total + " distinct flags"}>
        <Trend
          rows={timeline}
          fields={[["count", "Station flags", "#f4b942"]]}
          bars
          height={160}
        />
        <p>
          Screened against each station’s history. Severity reflects agreement
          between methods. Isolation Forest screens about 5%. These are leads
          for review, not confirmed incidents.
        </p>
      </Panel>
      <State error={error} />
      {!total && <p>No flagged observations.</p>}
      {details.map((r) => (
        <Panel
          title={r.city + " / " + r.station + " · " + r.date}
          key={r.id}
          action={
            <Select
              label="Investigation"
              items={["Open", "Acknowledged", "Investigating", "Resolved"]}
              value={r.status}
              onChange={(status) => update(r.id, status)}
            />
          }
        >
          <div className="row">
            <span
              style={{
                color: r.severity === "High" ? "var(--red)" : "var(--amber)",
              }}
            >
              {r.severity} · {r.methods.join(" / ")}
            </span>
            <b>
              {fmt(r.observed)} MWh · {fmt(r.deviation)}% deviation
            </b>
          </div>
          <p>
            Reference range {r.expected.map((n) => fmt(n)).join(" – ")} MWh ·{" "}
            {r.explanation}. {r.investigation}
          </p>
        </Panel>
      ))}
      <div className="row">
        <button
          disabled={!offset}
          onClick={() => {
            page(offset - 10);
            window.scrollTo(0, 0);
          }}
        >
          Previous
        </button>
        <button
          disabled={offset + 10 >= total}
          onClick={() => {
            page(offset + 10);
            window.scrollTo(0, 0);
          }}
        >
          Next
        </button>
      </div>
    </>
  );
}
