import { useData } from "../services/api";
import { Panel, State } from "../components/Common";
export default function Quality() {
  const res = useData("/quality");
  return (
    <>
      <p>
        Line numbers include the header. Source files remain unchanged. Invalid
        optional measurements are excluded per metric. Missing identifiers and
        required readings are quarantined. First usable key wins. Renewable
        shares use summed renewable and total generation on the same valid rows.
      </p>
      <State {...res} />
      {Object.values(res.data || {}).map((x) => (
        <Panel key={x.file} title={x.file}>
          <p>
            {x.start} – {x.end} · {x.accepted} of {x.rows} retained ·{" "}
            {x.duplicates} duplicates
          </p>
          {Object.entries(x.issues).map(([name, lines]) => (
            <details className="py-3" key={name}>
              <summary>
                {name} · {lines.length}
              </summary>
              <p>{lines.join(", ")}</p>
            </details>
          ))}
          <details>
            <summary>Schema, coverage and source fingerprint</summary>
            <pre className="overflow-auto">
              {JSON.stringify({ ...x, issues: undefined }, null, 2)}
            </pre>
          </details>
        </Panel>
      ))}
    </>
  );
}
