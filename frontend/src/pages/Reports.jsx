import { useState } from "react";
import { Download } from "lucide-react";
import { api } from "../services/api";
import { Panel, State } from "../components/Common";
export default function Reports({ scope }) {
  const [busy, set] = useState(""),
    [error, fail] = useState("");
  async function download(kind, format) {
    const filename = kind + "." + format;
    try {
      set(filename);
      fail("");
      const result = await api("/reports/" + filename + scope, { blob: true });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(result);
      a.download = "enersense-" + filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch (e) {
      fail(e.message);
    } finally {
      set("");
    }
  }
  return (
    <>
      <p>
        Each file uses the city, station and date range above. Forecast
        comparison evaluates daily consumption.
      </p>
      <State error={error} />
      <div className="grid2">
        {[
          "cities",
          "stations",
          "daily",
          "forecast",
          "anomalies",
          "sustainability",
        ].map((k) => (
          <Panel
            key={k}
            title={
              k === "forecast"
                ? "Forecast comparison"
                : k[0].toUpperCase() + k.slice(1)
            }
          >
            <div className="row">
              {["csv", "xlsx", "pdf"].map((f) => (
                <button
                  key={f}
                  disabled={!!busy}
                  onClick={() => download(k, f)}
                >
                  <Download />
                  {busy === k + "." + f ? "Preparing…" : f.toUpperCase()}
                </button>
              ))}
            </div>
          </Panel>
        ))}
      </div>
    </>
  );
}
