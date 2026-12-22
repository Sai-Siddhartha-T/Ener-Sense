import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  ChartSpline,
  TriangleAlert,
  Wrench,
  Leaf,
  Map,
  House,
  FileBarChart,
  SlidersHorizontal,
  Sparkles,
  Database,
  PanelLeftClose,
} from "lucide-react";
export const routes = [
  ["", "Overview", LayoutDashboard],
  ["analytics", "Energy analytics", ChartNoAxesCombined],
  ["forecasting", "Forecasting", ChartSpline],
  ["map", "City atlas", Map],
  ["anomalies", "Anomalies", TriangleAlert],
  ["maintenance", "Maintenance", Wrench],
  ["sustainability", "Sustainability", Leaf],
  ["household", "Household", House],
  ["simulator", "Simulator", SlidersHorizontal],
  ["assistant", "Energy assistant", Sparkles],
  ["reports", "Reports", FileBarChart],
  ["quality", "Data quality", Database],
];
export const allowed = (role) =>
  routes.filter(([path]) =>
    role === "Consumer"
      ? ["household", "assistant"].includes(path)
      : path !== "household" || role === "Administrator",
  );
export function Brand() {
  return (
    <div className="brand">
      <img width="34" src="/mark.svg" alt="" />
      <span>EnerSense</span>
    </div>
  );
}
export default function Sidebar({ user, close, toggle }) {
  return (
    <aside>
      <div className="row">
        <Brand />
        <button aria-label="Collapse navigation" onClick={toggle}>
          <PanelLeftClose />
        </button>
      </div>
      <nav>
        {allowed(user.role).map(([path, name, Icon], i) => (
          <div key={path}>
            {[0, 4, 8].includes(i) && (
              <small>
                {{ 0: "Workspace", 4: "Operations", 8: "Intelligence" }[i]}
              </small>
            )}
            <NavLink title={name} end onClick={close} to={"/" + path}>
              <Icon />
              <span>{name}</span>
            </NavLink>
          </div>
        ))}
      </nav>
      <div className="archive">
        <Database />
        <span>Historical records</span>
      </div>
    </aside>
  );
}
