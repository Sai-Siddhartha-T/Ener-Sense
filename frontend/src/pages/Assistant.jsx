import { useState } from "react";
import { Panel, State, Select } from "../components/Common";
import { api, useData } from "../services/api";
export default function Assistant({ user, scope }) {
  const homes = useData(user.role === "Administrator" ? "/households" : null),
    [uid, select] = useState("");
  const [q, set] = useState(""),
    [messages, add] = useState([]),
    [busy, toggle] = useState(false),
    [error, fail] = useState("");
  async function send(e) {
    e.preventDefault();
    toggle(true);
    fail("");
    try {
      const result = await api("/ai_summary" + scope, {
        method: "POST",
        body: { question: q, household: uid || undefined },
      });
      add([{ q, ...result }, ...messages]);
      set("");
    } catch (e) {
      fail(e.message);
    } finally {
      toggle(false);
    }
  }
  return (
    <>
      <Panel title="Ask about your records">
        <form onSubmit={send} className="stack">
          <div className="flex flex-wrap gap-2">
            {(user.role === "Consumer"
              ? ["How can I reduce household spending?"]
              : [
                  "Which city consumed the most?",
                  "Compare renewable shares",
                  "Forecast seven days of demand",
                  "Which stations are overdue?",
                  "Which anomalies need investigation?",
                  "Why did demand change?",
                ]
            ).map((x) => (
              <button type="button" key={x} onClick={() => set(x)}>
                {x}
              </button>
            ))}
          </div>
          {homes.data && (
            <Select
              label="Profile for household questions"
              value={uid || homes.data.uid}
              onChange={select}
              items={homes.data.ids}
            />
          )}
          <textarea
            aria-label="Question"
            required
            minLength={2}
            maxLength={500}
            placeholder="Ask an energy question…"
            value={q}
            onChange={(e) => set(e.target.value)}
          />
          <p>
            If configured, Gemini receives your question to select a
            calculation. Keep personal details out. Answers use local records.
          </p>
          <button className="primary" disabled={busy}>
            {busy ? "Checking records…" : "Ask assistant"}
          </button>
        </form>
        <State error={error} />
      </Panel>
      {messages.map((x, i) => (
        <Panel key={i} title={x.q}>
          <div>{x.insights}</div>
          <p className="mt-4">
            {x.provider} · {x.tool} · {x.source}
          </p>
        </Panel>
      ))}
    </>
  );
}
