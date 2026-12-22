import { useState } from "react";
import { api, useData } from "../services/api";
import { Panel, State, Table, Kpis, Select, fmt } from "../components/Common";
export default function Maintenance({ scope, user, version, refresh }) {
  const res = useData("/maintenance" + scope, version);
  const [edit, set] = useState(null),
    [error, fail] = useState(""),
    [month, change] = useState(""),
    [insights, tell] = useState("");
  const write = [
    "Administrator",
    "Station Operator",
    "Maintenance Engineer",
  ].includes(user.role);
  async function save(method, record) {
    try {
      await api("/maintenance" + (record.id ? "/" + record.id : ""), {
        method,
        body: method === "DELETE" ? undefined : record,
      });
      set(null);
      fail("");
      refresh();
    } catch (e) {
      fail(e.message);
    }
  }
  if (!res.data) return <State {...res} />;
  const { records, summary: s } = res.data;
  const orders = records
    .flatMap((x) => x.history)
    .sort((a, b) => a.due.localeCompare(b.due));
  return (
    <>
      <Kpis
        items={[
          ["Stations", s.total_records],
          ["Overdue", s.overdue],
          ["Next 10 days", s.due_soon],
          ["Standby", s.on_standby],
        ]}
      />
      <Panel
        title="Station directory"
        action={
          write && (
            <button
              className="primary"
              onClick={() =>
                set({
                  station: records[0].station,
                  due: "",
                  completed: null,
                  note: "",
                })
              }
            >
              Add work order
            </button>
          )
        }
      >
        <p>
          Reliability under 80% prompts review. Work dates use the full log and
          today’s date. Confirm older records with the operator.
        </p>
        <Table
          rows={records}
          columns={[
            ["Station", "station"],
            ["City", "city"],
            ["Recorded", "status"],
            ["Health", "health"],
            ["Reliability", "reliability"],
            ["Downtime h", "downtime_hours"],
            ["Last", "last"],
            [
              "Next",
              (r) => (
                <span className={r.overdue ? "text-amber-300" : ""}>
                  {fmt(r.next)} {r.overdue ? "· overdue" : ""}
                </span>
              ),
            ],
          ]}
        />
        <button
          className="mt-4"
          onClick={async () => {
            try {
              tell(
                (await api("/maintenance_ai" + scope, { method: "POST" }))
                  .insights,
              );
            } catch (e) {
              fail(e.message);
            }
          }}
        >
          Review schedule
        </button>
        <p>{insights}</p>
      </Panel>
      <State error={error} />
      {edit && (
        <Panel title={edit.id ? "Edit work order" : "New work order"}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              save(edit.id ? "PUT" : "POST", edit);
            }}
          >
            <div className="filters">
              <Select
                label="Station"
                items={records.map((r) => r.station)}
                value={edit.station}
                onChange={(station) => set({ ...edit, station })}
              />
              <label>
                Due date
                <input
                  required
                  type="date"
                  value={edit.due}
                  onChange={(e) => set({ ...edit, due: e.target.value })}
                />
              </label>
              <label>
                Completed on
                <input
                  type="date"
                  value={edit.completed || ""}
                  onChange={(e) =>
                    set({ ...edit, completed: e.target.value || null })
                  }
                />
              </label>
            </div>
            <label>
              Work description
              <input
                required
                maxLength={300}
                value={edit.note}
                onChange={(e) => set({ ...edit, note: e.target.value })}
              />
            </label>
            <div className="row">
              <button className="primary">Save work order</button>
              <button type="button" onClick={() => set(null)}>
                Cancel
              </button>
            </div>
          </form>
        </Panel>
      )}
      <Panel
        title="Service calendar & history"
        action={
          <label>
            Filter by due month
            <input
              type="month"
              value={month}
              onChange={(e) => change(e.target.value)}
            />
          </label>
        }
      >
        <Table
          rows={orders.filter((r) => r.due.startsWith(month))}
          columns={[
            ["Due", "due"],
            ["Station", "station"],
            ["Description", "note"],
            ["Completed", (r) => r.completed || "Pending"],
            ...(write
              ? [
                  [
                    "Actions",
                    (r) => (
                      <div className="row">
                        <button
                          onClick={() => {
                            set(r);
                            window.scrollTo(0, 250);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => {
                            if (confirm("Delete this work order?"))
                              save("DELETE", r);
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    ),
                  ],
                ]
              : []),
          ]}
        />
      </Panel>
    </>
  );
}
