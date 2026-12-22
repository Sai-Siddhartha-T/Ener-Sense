import { useState, useEffect } from "react";
const base = import.meta.env.VITE_API_BASE || "/api";
export function query(params = {}) {
  const args = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== "" && v != null),
  );
  return args.size ? "?" + args : "";
}
export async function api(
  path,
  { method = "GET", body, signal, blob = false } = {},
) {
  const response = await fetch(base + path, {
    credentials: "include",
    method,
    body: body ? JSON.stringify(body) : undefined,
    headers: body ? { "Content-Type": "application/json" } : {},
    signal,
  });
  if (!response.ok) {
    if (response.status === 401 && path != "/login")
      window.dispatchEvent(new Event("expired"));
    const detail = (await response.json().catch(() => ({}))).detail;
    throw new Error(
      typeof detail === "string"
        ? detail
        : detail?.[0]?.msg || "Request failed (" + response.status + ")",
    );
  }
  return blob ? response.blob() : response.json();
}
export function useData(path, version = 0) {
  const [state, set] = useState({});
  const key = path + ":" + version;
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then((data) => set({ key, data }))
      .catch((e) => {
        if (!controller.signal.aborted) set({ key, error: e.message });
      });
    return () => controller.abort();
  }, [path, key]);
  return state.key === key ? state : { loading: Boolean(path) };
}
