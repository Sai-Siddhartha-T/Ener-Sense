import React, { useEffect, useState } from "react";
import axios from "axios";
import Plot from "react-plotly.js";

const API_BASE = "http://127.0.0.1:8000/api";

export default function Forecasting() {
  const [model, setModel] = useState("ARIMA");
  const [horizon, setHorizon] = useState(30);
  const [city, setCity] = useState("");
  const [cities, setCities] = useState([]);
  const [target, setTarget] = useState("energy_generated_mwh");
  const [frequency, setFrequency] = useState("Daily");
  const [confidence, setConfidence] = useState(95);
  const [chartData, setChartData] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(false);

  // Fetch cities when component loads
  useEffect(() => {
    fetchCities();
  }, []);

  const fetchCities = async () => {
    try {
      const res = await axios.get(`${API_BASE}/cities`);
      setCities(res.data.cities || []);
    } catch (err) {
      console.error("❌ Error fetching cities:", err);
    }
  };

  // Auto-update chart when user changes parameters (optional)
  useEffect(() => {
    if (chartData) generateForecast();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, horizon, city, target, frequency]);

  const generateForecast = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/forecast`, {
        params: { model, horizon, city, target, frequency },
      });
      setChartData(res.data);
      setMetrics(res.data.metrics);
    } catch (err) {
      console.error("❌ Forecasting Error:", err);
    } finally {
      setLoading(false);
    }
  };

  const getYAxisLabel = () => {
    switch (target) {
      case "energy_generated_mwh":
        return "Energy Generated (MWh)";
      case "energy_consumed_mwh":
        return "Energy Consumed (MWh)";
      case "renewable_share_percent":
        return "Renewable Share (%)";
      case "carbon_emissions_kgco2":
        return "Carbon Emissions (kg CO₂)";
      default:
        return "Value";
    }
  };

  return (
    <div className="p-6 bg-white shadow rounded">
      <h2 className="text-2xl font-bold mb-4">🔮 Forecasting Dashboard</h2>

      {/* --- Controls Section --- */}
      <div className="grid grid-cols-6 gap-4 mb-6">
        {/* Model Type */}
        <div>
          <label className="block text-gray-600 text-sm mb-1">Model Type</label>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="border p-2 rounded w-full"
          >
            <option value="ARIMA">ARIMA</option>
            <option value="Prophet">Prophet</option>
            <option value="LSTM">LSTM</option>
            <option value="XGBoost">XGBoost</option>
          </select>
        </div>

        {/* City Dropdown */}
        <div>
          <label className="block text-gray-600 text-sm mb-1">City</label>
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="border p-2 rounded w-full"
          >
            <option value="">All Cities</option>
            {cities.map((c, idx) => (
              <option key={idx} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {/* Forecast Horizon */}
        <div>
          <label className="block text-gray-600 text-sm mb-1">Forecast Horizon (Days)</label>
          <input
            type="number"
            value={horizon}
            onChange={(e) => setHorizon(e.target.value)}
            className="border p-2 rounded w-full"
          />
        </div>

        {/* Target Metric */}
        <div>
          <label className="block text-gray-600 text-sm mb-1">Target Metric</label>
          <select
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="border p-2 rounded w-full"
          >
            <option value="energy_generated_mwh">Energy Generated (MWh)</option>
            <option value="energy_consumed_mwh">Energy Consumed (MWh)</option>
            <option value="renewable_share_percent">Renewable Share (%)</option>
            <option value="carbon_emissions_kgco2">Carbon Emissions (kg CO₂)</option>
          </select>
        </div>

        {/* Frequency */}
        <div>
          <label className="block text-gray-600 text-sm mb-1">Frequency</label>
          <select
            value={frequency}
            onChange={(e) => setFrequency(e.target.value)}
            className="border p-2 rounded w-full"
          >
            <option value="Daily">Daily</option>
            <option value="Weekly">Weekly</option>
            <option value="Monthly">Monthly</option>
          </select>
        </div>

        {/* Confidence Interval */}
        <div>
          <label className="block text-gray-600 text-sm mb-1">Confidence Interval (%)</label>
          <input
            type="number"
            value={confidence}
            onChange={(e) => setConfidence(e.target.value)}
            className="border p-2 rounded w-full"
          />
        </div>
      </div>

      {/* --- Generate Button --- */}
      <div className="flex justify-end mb-4">
        <button
          onClick={generateForecast}
          disabled={loading}
          className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded transition"
        >
          {loading ? "Generating..." : "Generate Forecast"}
        </button>
      </div>

      {/* --- Chart Section --- */}
      {chartData ? (
        <Plot
          data={[
            {
              x: chartData.dates,
              y: chartData.actual,
              type: "scatter",
              mode: "lines",
              name: "Actual",
              line: { color: "#ff7f0e", width: 2 },
            },
            {
              x: chartData.dates,
              y: chartData.predicted,
              type: "scatter",
              mode: "lines",
              name: "Predicted",
              line: { color: "#1f77b4", width: 3 },
            },
          ]}
          layout={{
            title: `${model} Forecast for ${city || "All Cities"} (${frequency}, ${target.replaceAll("_", " ")})`,
            autosize: true,
            height: 480,
            margin: { l: 70, r: 30, b: 70, t: 50 },
            xaxis: {
              title: "Date",
              showgrid: true,
              zeroline: false,
            },
            yaxis: {
              title: getYAxisLabel(),
              showgrid: true,
              zeroline: false,
            },
            legend: { orientation: "h", y: -0.3 },
          }}
          config={{ responsive: true, displaylogo: false }}
          style={{ width: "100%" }}
        />
      ) : (
        <p className="text-gray-500">No forecast generated yet. Choose parameters and click “Generate”.</p>
      )}

      {/* --- Metrics Section --- */}
      {metrics && (
        <div className="mt-6 text-lg text-gray-700">
          <span className="font-semibold">📈 Model Metrics:</span>{" "}
          RMSE: {metrics.rmse?.toFixed?.(2) ?? "-"} | MAE: {metrics.mae?.toFixed?.(2) ?? "-"} | R²:{" "}
          {metrics.r2?.toFixed?.(3) ?? "-"} | MAPE: {metrics.mape?.toFixed?.(2) ?? "-"}%
        </div>
      )}
    </div>
  );
}
