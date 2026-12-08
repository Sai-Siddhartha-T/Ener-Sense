import React, { useEffect, useState } from "react";
import axios from "axios";
import Plot from "react-plotly.js";
import { getSummary, getAISummary } from "../services/api";

const API_BASE = "http://127.0.0.1:8000/api";

export default function DashboardHome() {
  const [summary, setSummary] = useState(null);
  const [timeSeries, setTimeSeries] = useState(null);
  const [citySummary, setCitySummary] = useState(null);
  const [aiSummary, setAiSummary] = useState("Generating insights...");

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      // Fetch all datasets in parallel
      const [summaryRes, tsRes, cityRes, aiRes] = await Promise.all([
        axios.get(`${API_BASE}/data/summary`),
        axios.get(`${API_BASE}/timeseries`),
        axios.get(`${API_BASE}/city_summary`),
        getAISummary(),
      ]);

      setSummary(summaryRes.data);
      setTimeSeries(tsRes.data);
      setCitySummary(cityRes.data);
      setAiSummary(aiRes.ai_summary || "No AI insights available.");
    } catch (err) {
      console.error("❌ Dashboard data load error:", err);
      setAiSummary("Failed to load AI insights.");
    }
  }

  if (!summary || !timeSeries || !citySummary)
    return <div className="p-6 text-gray-600">Loading Dashboard...</div>;

  return (
    <div className="p-6 bg-gray-50 min-h-screen space-y-8">
      <h2 className="text-3xl font-bold mb-4">Dashboard Home</h2>

      {/* ===== Top KPIs ===== */}
      <div className="grid grid-cols-6 gap-4">
        <Card title="Total Energy Generated" value={`${summary.total_generated_mwh} MWh`} />
        <Card title="Total Energy Consumed" value={`${summary.total_consumed_mwh} MWh`} />
        <Card title="Renewable Share" value={`${summary.renewable_share_percent}%`} />
        <Card title="Peak Load" value={`${summary.peak_load_mw} MW`} />
        <Card
          title="Avg Carbon Emission"
          value={`${Math.round(
            citySummary.reduce((a, b) => a + b.carbon_emissions_kgco2, 0) /
              citySummary.length
          )} kgCO₂`}
        />
        <Card
          title="Grid Reliability"
          value={`${(
            (citySummary.reduce((a, b) => a + b.reliability_index, 0) /
              citySummary.length) *
            100
          ).toFixed(1)} %`}
        />
      </div>

      {/* ===== Energy Generated vs Consumed ===== */}
      <Section title="Energy Generation vs Consumption">
        <Plot
          data={[
            {
              x: timeSeries.dates,
              y: timeSeries.generated,
              type: "scatter",
              mode: "lines+markers",
              name: "Generated (MWh)",
              line: { color: "#2563eb" },
            },
            {
              x: timeSeries.dates,
              y: timeSeries.consumed,
              type: "scatter",
              mode: "lines+markers",
              name: "Consumed (MWh)",
              line: { color: "#f97316" },
            },
          ]}
          layout={{
            height: 400,
            xaxis: { title: "Date" },
            yaxis: { title: "Energy (MWh)" },
            legend: { orientation: "h" },
            margin: { t: 40, l: 50, r: 20 },
          }}
          style={{ width: "100%" }}
        />
      </Section>

      {/* ===== Sustainability & Carbon Insights ===== */}
      <Section title="Sustainability & Carbon Insights">
        <Plot
          data={[
            {
              x: timeSeries.dates,
              y: timeSeries.generated,
              type: "scatter",
              mode: "lines",
              name: "Energy Generated (MWh)",
              line: { color: "#1d4ed8" },
              yaxis: "y1",
            },
            {
              x: timeSeries.dates,
              y: timeSeries.carbon_emissions,
              type: "scatter",
              mode: "lines",
              name: "Carbon Emissions (kgCO₂)",
              line: { color: "#dc2626", dash: "dot" },
              yaxis: "y2",
            },
          ]}
          layout={{
            height: 400,
            xaxis: { title: "Date" },
            yaxis: { title: "Energy (MWh)", side: "left" },
            yaxis2: {
              title: "Carbon Emissions (kgCO₂)",
              overlaying: "y",
              side: "right",
            },
            legend: { orientation: "h" },
            margin: { t: 40, l: 50, r: 50 },
          }}
          style={{ width: "100%" }}
        />
      </Section>

      {/* ===== City-wise Energy & Sustainability Overview ===== */}
      <Section title="City-wise Energy & Sustainability Overview">
        <Plot
          data={[
            {
              x: citySummary.map((c) => c.city_name || c.city),
              y: citySummary.map((c) => c.energy_generated_MWh),
              type: "bar",
              name: "Generated (MWh)",
              marker: { color: "#1f77b4" },
            },
            {
              x: citySummary.map((c) => c.city_name || c.city),
              y: citySummary.map((c) => c.renewable_share_percent),
              type: "scatter",
              mode: "lines+markers",
              name: "Renewable Share (%)",
              yaxis: "y2",
              line: { color: "#2ca02c", width: 3 },
            },
          ]}
          layout={{
            height: 400,
            xaxis: { title: "City" },
            yaxis: { title: "Generated Energy (MWh)" },
            yaxis2: {
              title: "Renewable Share (%)",
              overlaying: "y",
              side: "right",
              range: [0, 100],
            },
            legend: { orientation: "h", y: -0.3 },
          }}
          style={{ width: "100%" }}
        />
      </Section>

      {/* ===== System Reliability & Downtime ===== */}
      <Section title="System Reliability & Downtime">
        <Plot
          data={[
            {
              x: citySummary.map((c) => c.city_name || c.city),
              y: citySummary.map((c) => c.reliability_index),
              type: "scatter",
              mode: "lines+markers",
              name: "Reliability Index",
              line: { color: "#17becf", width: 3 },
            },
            {
              x: citySummary.map((c) => c.city_name || c.city),
              y: citySummary.map((c) => c.downtime_hours),
              type: "bar",
              name: "Downtime (hrs)",
              yaxis: "y2",
              marker: { color: "#d62728" },
            },
          ]}
          layout={{
            height: 400,
            xaxis: { title: "City" },
            yaxis: { title: "Reliability Index", range: [0, 1] },
            yaxis2: {
              title: "Downtime (hrs)",
              overlaying: "y",
              side: "right",
            },
            legend: { orientation: "h", y: -0.3 },
          }}
          style={{ width: "100%" }}
        />
      </Section>

      {/* ===== AI-Powered Energy Summary ===== */}
      <div className="bg-white shadow rounded p-5 border border-gray-200">
        <h3 className="text-xl font-semibold mb-2 flex items-center gap-2">
          🤖 AI-Powered Energy Insight
        </h3>
        <p className="text-gray-700 leading-relaxed whitespace-pre-line">
          {aiSummary}
        </p>
      </div>
    </div>
  );
}

/* ===== Helper Components ===== */
const Card = ({ title, value }) => (
  <div className="p-4 bg-white shadow rounded-lg text-center">
    <div className="text-gray-500 text-sm">{title}</div>
    <div className="text-2xl font-bold">{value}</div>
  </div>
);

const Section = ({ title, children }) => (
  <div className="p-6 bg-white shadow rounded-lg">
    <h3 className="text-xl font-semibold mb-4">{title}</h3>
    {children}
  </div>
);
