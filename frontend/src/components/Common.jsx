import { Component, useEffect, useState } from "react";
import { animate, useReducedMotion } from "framer-motion";
import { CircleAlert } from "lucide-react";
export const gen = "energy_generated_mwh",
  use = "energy_consumed_mwh",
  ren = "renewable_energy_mwh",
  share = "renewable_share_percent",
  co2 = "carbon_emissions_kgco2";
export const fmt = (x, d = 2) =>
  x == null
    ? "Unavailable"
    : typeof x === "number"
      ? x.toLocaleString("en-US", { maximumFractionDigits: d })
      : String(x);
export function State({ error, loading, children }) {
  return error ? (
    <p className="error" role="alert">
      <CircleAlert />
      {error}
    </p>
  ) : loading ? (
    <div role="status" className="skeleton">
      Loading records…
    </div>
  ) : (
    children
  );
}
export class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e) {
    console.error(e);
  }
  render() {
    return this.state.failed
      ? this.props.fallback || (
          <p className="error">
            This view could not load.{" "}
            <button onClick={() => location.reload()}>Reload</button>
          </p>
        )
      : this.props.children;
  }
}
export function Panel({ title, action, children, className = "" }) {
  return (
    <section className={"panel " + className}>
      <div className="row">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
function Count({ value }) {
  const [n, set] = useState(value);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (typeof value !== "number" || reduce) return;
    const control = animate(0, value, { duration: 0.45, onUpdate: set });
    return () => control.stop();
  }, [value, reduce]);
  return fmt(
    reduce || typeof value !== "number"
      ? value
      : Number.isInteger(value)
        ? Math.round(n)
        : n,
  );
}
export function Kpis({ items }) {
  return (
    <div className="kpis">
      {items.map(([label, value, unit, Icon, color, info]) => (
        <article key={label} style={{ "--tone": color || "var(--blue)" }}>
          <div className="metric">
            {Icon && <Icon />}
            {label}
          </div>
          <strong>
            <Count value={value} />
          </strong>{" "}
          {value != null && <em>{unit}</em>}
          {info && <p>{info}</p>}
        </article>
      ))}
    </div>
  );
}
export function Table({ rows, columns }) {
  return rows?.length ? (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {columns.map(([name]) => (
              <th key={name}>{name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id ?? i}>
              {columns.map(([name, key]) => (
                <td key={name}>
                  {typeof key === "function" ? key(r) : fmt(r[key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <p>No matching records.</p>
  );
}
export function Select({ label, items, value, onChange, ...attrs }) {
  return (
    <label>
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...attrs}
      >
        {items.map((x) => {
          const [key, text] = Array.isArray(x) ? x : [x, x];
          return (
            <option value={key} key={key}>
              {text}
            </option>
          );
        })}
      </select>
    </label>
  );
}
