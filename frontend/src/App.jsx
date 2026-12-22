import { GoogleOAuthProvider, GoogleLogin } from "@react-oauth/google";
import { useEffect, useState, lazy, Suspense } from "react";
import {
  BrowserRouter,
  Link,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  Menu,
  Search,
  Bell,
  LogOut,
  ChevronDown,
  ArrowRight,
  X,
} from "lucide-react";
import { motion, MotionConfig } from "framer-motion";
import { api, query, useData } from "./services/api";
import Sidebar, { allowed, Brand } from "./components/Sidebar";
import { Boundary, State, Select } from "./components/Common";

const modules = import.meta.glob("./pages/*.jsx");
const pages = Object.fromEntries(
  Object.entries(modules).map(([path, load]) => [
    path.split("/").pop().split(".")[0],
    lazy(load),
  ]),
);
const names = {
  "": "DashboardHome",
  analytics: "EnergyAnalytics",
  forecasting: "Forecasting",
  map: "Map",
  anomalies: "Anomalies",
  maintenance: "Maintenance",
  sustainability: "Sustainability",
  household: "Household",
  simulator: "Simulator",
  assistant: "Assistant",
  reports: "Reports",
  quality: "Quality",
};

function Login({ setUser }) {
  const [error, setError] = useState("");
  const clientId =
    import.meta.env.VITE_GOOGLE_CLIENT_ID || window.__GOOGLE_CLIENT_ID__;
  async function login(credential) {
    setError("");
    try {
      setUser(
        await api("/auth/google", { method: "POST", body: { credential } }),
      );
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <div className="login">
      <div className="intro">
        <Brand />
        <h1>
          Energy
          <br />
          intelligence<span>.</span>
        </h1>
        <p>Explore the grid, from individual households to entire cities.</p>
        <svg viewBox="0 0 600 220" aria-hidden="true">
          {Array.from({ length: 32 }, (_, i) => (
            <path
              key={i}
              fill="none"
              stroke={i % 3 ? "#32bffd" : "#30f4c4"}
              opacity={0.32 + i * 0.012}
              d={`M0 ${90 + i * 3} C160 ${-90 + i * 7} 215 ${360 - i * 10} 350 ${125 - i * 3} S490 ${i * 8} 600 ${30 + i * 4}`}
            />
          ))}
        </svg>
      </div>
      <section className="panel stack">
        <small>Workspace access</small>
        <h2>Continue with Google</h2>
        <p>
          Sign in or create your EnerSense account with your Google account.
        </p>
        {clientId ? (
          <GoogleOAuthProvider clientId={clientId}>
            <GoogleLogin
              onSuccess={(result) =>
                result.credential
                  ? login(result.credential)
                  : setError("Google did not return a sign-in credential.")
              }
              onError={() =>
                setError("Google sign-in could not start. Please try again.")
              }
            />
          </GoogleOAuthProvider>
        ) : (
          <p className="error" role="alert">
            Google sign-in needs a Google OAuth client ID. Set
            VITE_GOOGLE_CLIENT_ID in frontend/.env.local and GOOGLE_CLIENT_ID in
            backend/.env, then restart both servers.
          </p>
        )}
        <State error={error} />
      </section>
    </div>
  );
}

function Workspace({ user, setUser }) {
  const path = useLocation().pathname.slice(1);
  const navigate = useNavigate();
  const menu = allowed(user.role),
    entry = menu.find(([id]) => id === path);
  const [collapsed, collapse] = useState(false),
    [open, show] = useState(false),
    [popup, pop] = useState(""),
    [term, search] = useState("");
  const [filters, set] = useState({
    city: "",
    station: "",
    start: "",
    end: "",
  });
  const [version, refresh] = useState(0);
  const staff = user.role !== "Consumer";
  const meta = useData(staff ? "/cities" : null);
  const scope = query(filters);
  const alerts = useData(staff ? "/anomalies" + scope : null, version);
  const data = meta.data;
  useEffect(() => {
    pop("");
    show(false);
    window.scrollTo(0, 0);
  }, [path]);
  useEffect(() => {
    const key = (e) => {
      if (e.key === "Escape") {
        pop("");
        show(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        pop("Search");
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  if (!entry) return <Navigate to={"/" + menu[0][0]} replace />;
  const Page = pages[names[path]];
  const filterable = staff && !["quality", "household"].includes(path);
  const props = {
    filters,
    set,
    scope,
    user,
    meta: data,
    alerts,
    refresh: () => refresh((v) => v + 1),
    version,
  };
  const hits = menu.filter(([, name]) =>
    name.toLowerCase().includes(term.toLowerCase()),
  );
  return (
    <div
      className={"shell " + (collapsed ? "mini " : "") + (open ? "show" : "")}
    >
      <Sidebar
        user={user}
        close={() => show(false)}
        toggle={() => {
          collapse(!collapsed);
          show(false);
        }}
      />
      {open && (
        <button
          aria-label="Close menu"
          onClick={() => show(false)}
          className="shade"
        />
      )}
      <main>
        <header>
          <button
            aria-label="Toggle menu"
            onClick={() => {
              if (window.innerWidth <= 950) show(!open);
              else collapse(!collapsed);
            }}
          >
            <Menu />
          </button>
          <div className="compact-logo">
            <Brand />
          </div>
          <button className="search" onClick={() => pop("Search")}>
            <Search />
            <span>Search workspace</span>
            <kbd>Ctrl K</kbd>
          </button>
          <div className="grow" />
          {staff && (
            <button title="Notifications" onClick={() => pop("Notifications")}>
              <Bell />
              {alerts.data?.active > 0 && <i />}
            </button>
          )}
          <button className="profile" onClick={() => pop("Profile")}>
            <b>{user.name[0].toUpperCase()}</b>
            <div>
              {user.name}
              <p>{user.role}</p>
            </div>
            <ChevronDown />
          </button>
        </header>
        {popup && (
          <>
            <button
              className="shade"
              aria-label="Close"
              onClick={() => pop("")}
            />
            <section className="popup panel stack">
              <div className="row">
                <h2>{popup}</h2>
                <button title="Close" onClick={() => pop("")}>
                  <X />
                </button>
              </div>
              {popup === "Search" ? (
                <>
                  <input
                    autoFocus
                    placeholder="Find a page, city or station"
                    value={term}
                    onChange={(e) => search(e.target.value)}
                  />
                  {hits.map(([id, title]) => (
                    <Link key={id} onClick={() => pop("")} to={"/" + id}>
                      {title}
                    </Link>
                  ))}
                  {term &&
                    data?.stations
                      .filter((s) =>
                        (s.city + " " + s.station_id)
                          .toLowerCase()
                          .includes(term.toLowerCase()),
                      )
                      .map((s) => (
                        <button
                          key={s.station_id}
                          onClick={() => {
                            set({
                              ...filters,
                              city: s.city,
                              station: s.station_id,
                            });
                            pop("");
                            navigate("/analytics");
                          }}
                        >
                          {s.city} · {s.station_id}
                        </button>
                      ))}
                  {!hits.length &&
                    !data?.stations.some((s) =>
                      (s.city + " " + s.station_id)
                        .toLowerCase()
                        .includes(term.toLowerCase()),
                    ) && <p>No matches</p>}
                </>
              ) : popup === "Profile" ? (
                <>
                  <p>
                    {user.name} · {user.role}
                  </p>
                  <button
                    onClick={async () => {
                      await api("/logout", { method: "POST" });
                      setUser(null);
                    }}
                  >
                    <LogOut /> Sign out
                  </button>
                </>
              ) : (
                <State {...alerts}>
                  <p>
                    {alerts.data?.active} unresolved flags in this selection
                  </p>
                  {alerts.data?.details
                    .filter((x) => x.status !== "Resolved")
                    .slice(0, 4)
                    .map((x) => (
                      <p key={x.id}>
                        {x.date} · {x.station} · {x.severity}
                      </p>
                    ))}
                  <Link onClick={() => pop("")} to="/anomalies">
                    Review anomalies
                  </Link>
                </State>
              )}
            </section>
          </>
        )}
        <div className="content">
          <div className="heading">
            <div>
              <small>Energy intelligence</small>
              <h1>{entry[1]}</h1>
            </div>
            {filterable && data && (
              <div className="filters">
                <Select
                  label="City"
                  value={filters.city}
                  onChange={(city) => set({ ...filters, city, station: "" })}
                  items={[["", "All cities"], ...data.cities]}
                />
                <Select
                  label="Station"
                  value={filters.station}
                  onChange={(station) => set({ ...filters, station })}
                  items={[
                    ["", "All stations"],
                    ...data.stations
                      .filter((s) => !filters.city || filters.city === s.city)
                      .map((s) => s.station_id),
                  ]}
                />
                {["start", "end"].map((key) => (
                  <label key={key}>
                    {key === "start" ? "From" : "Through"}
                    <input
                      type="date"
                      min={data.start}
                      max={data.end}
                      value={filters[key] || data[key]}
                      onChange={(e) =>
                        set({ ...filters, [key]: e.target.value })
                      }
                    />
                  </label>
                ))}
                {scope && (
                  <button
                    title="Clear filters"
                    onClick={() =>
                      set({ city: "", station: "", start: "", end: "" })
                    }
                  >
                    <X />
                  </button>
                )}
              </div>
            )}
          </div>
          <State error={meta.error} loading={filterable && meta.loading}>
            <Boundary key={path}>
              <Suspense fallback={<State loading />}>
                <motion.div
                  key={path + scope}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="stack"
                >
                  <Page {...props} />
                </motion.div>
              </Suspense>
            </Boundary>
          </State>
        </div>
      </main>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState();
  useEffect(() => {
    const expire = () => setUser(null);
    window.addEventListener("expired", expire);
    api("/me").then(setUser).catch(expire);
    return () => window.removeEventListener("expired", expire);
  }, []);
  return (
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        {user === undefined ? (
          <State loading />
        ) : user ? (
          <Workspace user={user} setUser={setUser} />
        ) : (
          <Login setUser={setUser} />
        )}
      </MotionConfig>
    </BrowserRouter>
  );
}
