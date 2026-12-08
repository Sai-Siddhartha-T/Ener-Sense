// frontend/src/pages/Maintenance.js
import React, { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "../components/ui/card";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Loader2, Wrench, AlertTriangle, Clock, CheckCircle2, Sparkles } from "lucide-react";

export default function Maintenance() {
  const [data, setData] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [city, setCity] = useState("");
  const [status, setStatus] = useState("");
  const [ai, setAi] = useState("");

  async function fetchData() {
    setLoading(true);
    const params = new URLSearchParams();
    if (city) params.append("city", city);
    if (status) params.append("status", status);
    const res = await fetch(`http://localhost:8000/api/maintenance?${params.toString()}`);
    const json = await res.json();
    setData(json.records || []);
    setSummary(json.summary || {});
    setLoading(false);
  }

  async function fetchAI() {
    setAi("Generating AI insights...");
    const res = await fetch("http://localhost:8000/api/maintenance_ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city, status_summary: summary }),
    });
    const json = await res.json();
    setAi(json.insights || "No insights available");
  }

  useEffect(() => {
    fetchData();
  }, [city, status]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500">
        <Loader2 className="animate-spin mr-2" /> Loading maintenance data...
      </div>
    );
  }

  const barData = data
    .slice(0, 10)
    .map((d) => ({
      name: d.station_id || d.city_name,
      value: Math.max(d.days_to_next || 0, 0),
    }));

  return (
    <div className="p-8 space-y-6">
      <h2 className="text-3xl font-bold flex items-center gap-2">
        <Wrench className="text-indigo-600" /> Maintenance & Operations
      </h2>

      <div className="flex gap-4">
        <input
          placeholder="City (blank = all)"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="border rounded px-3 py-2 shadow-sm"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="border rounded px-3 py-2 shadow-sm"
        >
          <option value="">All Status</option>
          <option value="Active">Active</option>
          <option value="Standby">Standby</option>
          <option value="Under Maintenance">Under Maintenance</option>
        </select>
        <button
          onClick={fetchData}
          className="bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700"
        >
          Refresh
        </button>
        <button
          onClick={fetchAI}
          className="ml-auto flex items-center gap-2 bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700"
        >
          <Sparkles className="w-5 h-5" /> Generate AI Insights
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4 mt-6">
        <Card>
          <CardHeader><CardTitle>Total Records</CardTitle></CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{summary.total_records || 0}</p>
          </CardContent>
        </Card>
        <Card className="border-yellow-400">
          <CardHeader><CardTitle>Due Soon</CardTitle></CardHeader>
          <CardContent className="flex items-center gap-2 text-yellow-600">
            <Clock className="w-5 h-5" />
            <p className="text-2xl font-semibold">{summary.due_soon || 0}</p>
          </CardContent>
        </Card>
        <Card className="border-red-400">
          <CardHeader><CardTitle>Overdue</CardTitle></CardHeader>
          <CardContent className="flex items-center gap-2 text-red-600">
            <AlertTriangle className="w-5 h-5" />
            <p className="text-2xl font-semibold">{summary.overdue || 0}</p>
          </CardContent>
        </Card>
        <Card className="border-green-400">
          <CardHeader><CardTitle>Standby Units</CardTitle></CardHeader>
          <CardContent className="flex items-center gap-2 text-green-600">
            <CheckCircle2 className="w-5 h-5" />
            <p className="text-2xl font-semibold">{summary.on_standby || 0}</p>
          </CardContent>
        </Card>
      </div>

      {/* Maintenance Trend */}
      <Card>
        <CardHeader><CardTitle>Upcoming Maintenance Schedule (Days Remaining)</CardTitle></CardHeader>
        <CardContent>
          <div style={{ width: "100%", height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip formatter={(v) => [`${v} days`, "Next Maintenance"]} />
                <Bar dataKey="value" fill="#6366f1" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Maintenance Table */}
      <Card>
        <CardHeader><CardTitle>Maintenance Records</CardTitle></CardHeader>
        <CardContent>
          <table className="w-full text-sm border-collapse">
            <thead className="bg-gray-100 text-gray-700">
              <tr>
                {["City", "Station", "Operator", "Last", "Next", "Status", "Days_To_Next"].map((h) => (
                  <th key={h} className="p-2 border-b text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((d, i) => (
                <tr key={i} className="border-b hover:bg-gray-50 transition">
                  <td className="p-2">{d.city_name}</td>
                  <td className="p-2">{d.station_id}</td>
                  <td className="p-2">{d.operator_name}</td>
                  <td className="p-2">{d.last_maintenance_date}</td>
                  <td className="p-2">{d.next_scheduled_maintenance}</td>
                  <td className={`p-2 font-medium ${
                    d.status === "Active" ? "text-green-600"
                      : d.status === "Standby" ? "text-blue-600"
                      : "text-red-600"
                  }`}>
                    {d.status}
                  </td>
                  <td className={`p-2 ${d.days_to_next <= 0 ? "text-red-600" : ""}`}>
                    {d.days_to_next} days
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* AI Insights */}
      {ai && (
        <Card>
          <CardHeader><CardTitle>🤖 Maintenance AI Insights</CardTitle></CardHeader>
          <CardContent>
            <pre className="text-gray-700 whitespace-pre-wrap">
              {Array.isArray(ai) ? ai.join("\n") : ai}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
