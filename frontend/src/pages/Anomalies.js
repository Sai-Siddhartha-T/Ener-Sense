import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import {
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Scatter,
} from "recharts";
import AnomalyPie from "../components/Charts/AnomalyPie";
import AnomalyHeatmap from "../components/Charts/AnomalyHeatmap";
import { Loader2, Sparkles } from "lucide-react";

export default function Anomalies() {
  const [cities, setCities] = useState(["All Cities"]);
  const [city, setCity] = useState("All Cities");
  const [anomalyData, setAnomalyData] = useState(null);
  const [tsData, setTsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiInsight, setAiInsight] = useState("");
  const [chartMetric, setChartMetric] = useState("energy_consumed_mwh");

  // Load cities
  useEffect(() => {
    fetch("http://localhost:8000/api/cities")
      .then((r) => r.json())
      .then((j) => {
        const cityList = Array.isArray(j.cities) ? j.cities : [];
        const unique = ["All Cities", ...new Set(cityList)];
        setCities(unique);
      })
      .catch(() => setCities(["All Cities"]));
  }, []);

  // Fetch anomaly + timeseries
  useEffect(() => {
    if (!city) return;
    setLoading(true);

    // Construct URLs cleanly
    const cityParam =
      city === "All Cities" || city === "All"
        ? ""
        : `?city=${encodeURIComponent(city)}`;

    const anomaliesUrl = `http://localhost:8000/api/anomalies${cityParam}`;
    const timeseriesUrl =
      city === "All Cities" || city === "All"
        ? `http://localhost:8000/api/timeseries?limit=365`
        : `http://localhost:8000/api/timeseries?city=${encodeURIComponent(city)}&limit=365`;

    Promise.all([
      fetch(anomaliesUrl).then((r) => r.json()),
      fetch(timeseriesUrl).then((r) => r.json()),
    ])
      .then(([aJson, tJson]) => {
        setAnomalyData({
          total_records: aJson.total_records || 0,
          anomalies_detected: aJson.anomalies_detected || 0,
          anomaly_rate_percent: aJson.anomaly_rate_percent || 0,
          energy_loss_estimate_mwh: aJson.energy_loss_estimate_mwh || 0,
          renewable: aJson.renewable || 0,
          non_renewable: aJson.non_renewable || 0,
          details: aJson.details || [],
          heatmap: aJson.heatmap || [],
        });

        setTsData({
          dates: tJson.dates || [],
          generated: tJson.generated?.map(Number) || [],
          consumed: tJson.consumed?.map(Number) || [],
          carbon: tJson.carbon_emissions?.map(Number) || [],
        });
      })
      .catch((err) => {
        console.error("Fetch error:", err);
        setAnomalyData({
          total_records: 0,
          anomalies_detected: 0,
          anomaly_rate_percent: 0,
          energy_loss_estimate_mwh: 0,
          renewable: 0,
          non_renewable: 0,
          details: [],
          heatmap: [],
        });
        setTsData({ dates: [], generated: [], consumed: [], carbon: [] });
      })
      .finally(() => setLoading(false));
  }, [city]);

  // Gemini AI
  async function fetchAIInsights() {
    if (!anomalyData) return;
    setAiLoading(true);
    setAiInsight("Generating AI insights...");
    try {
      const res = await fetch("http://localhost:8000/api/ai_summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          city: city === "All Cities" ? null : city,
          anomalies_summary: {
            anomalies_detected: anomalyData.anomalies_detected,
            energy_loss_estimate_mwh: anomalyData.energy_loss_estimate_mwh,
          },
        }),
      });
      const j = await res.json();
      setAiInsight(j.insights || j.ai_summary || "No insights available.");
    } catch (e) {
      setAiInsight("Error generating AI insights.");
    } finally {
      setAiLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center text-lg text-gray-600">
        <Loader2 className="animate-spin w-6 h-6 mr-2" /> Loading anomaly data...
      </div>
    );
  }

  // Build chart data
  const chartData =
    tsData?.dates?.map((d, i) => ({
      date: d,
      energy_generated_mwh: tsData.generated[i] || 0,
      energy_consumed_mwh: tsData.consumed[i] || 0,
    })) || [];

  const anomalies = new Map();
  anomalyData?.details?.forEach((a) => {
    const key = new Date(a.date).toISOString().split("T")[0];
    anomalies.set(key, a);
  });

  const plotData = chartData.map((row) => ({
    ...row,
    anomaly: anomalies.has(row.date),
    anomaly_value: anomalies.get(row.date)?.value || null,
  }));

  const tooltipFormatter = (value) =>
    isNaN(value)
      ? ["0 MWh", "Energy"]
      : [`${Number(value).toFixed(2)} MWh`, chartMetric === "energy_generated_mwh" ? "Generated" : "Consumed"];

  return (
    <div className="p-8 space-y-6">
      <h2 className="text-3xl font-bold flex items-center gap-2">
        ⚡ Smart Anomaly Detection Dashboard
      </h2>
      <p className="text-gray-500">
        Real-time ML insights detecting unusual patterns in energy generation and consumption across cities.
      </p>

      {/* City + AI */}
      <div className="flex items-center gap-4">
        <label className="font-medium">City:</label>
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="border border-gray-300 rounded-md px-3 py-2 shadow-sm"
        >
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <button
          onClick={fetchAIInsights}
          disabled={aiLoading}
          className={`ml-auto flex items-center gap-2 px-4 py-2 rounded-lg text-white transition ${
            aiLoading ? "bg-indigo-400" : "bg-indigo-600 hover:bg-indigo-700"
          }`}
        >
          <Sparkles className="w-5 h-5" />
          {aiLoading ? "Generating..." : "Generate AI Insights"}
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4">
        {[
          {
            title: "Total Records Analyzed",
            val: anomalyData.total_records,
            desc: "Data points processed for anomaly analysis",
          },
          {
            title: "Anomalies Detected",
            val: anomalyData.anomalies_detected,
            desc: `${anomalyData.anomaly_rate_percent}% of total records`,
            color: "text-red-600",
          },
          {
            title: "Estimated Energy Loss",
            val: `${Number(anomalyData.energy_loss_estimate_mwh).toFixed(2)} MWh`,
            desc: "From over-consumption anomalies",
            color: "text-yellow-600",
          },
          {
            title: "Renewable Share",
            val: `Renewable: ${Number(anomalyData.renewable).toFixed(2)} MWh`,
            desc: `Non-renewable: ${Number(anomalyData.non_renewable).toFixed(2)} MWh`,
            color: "text-green-600",
          },
        ].map((card, i) => (
          <Card key={i}>
            <CardHeader>
              <CardTitle>{card.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className={`text-3xl font-semibold ${card.color || ""}`}>
                {card.val}
              </p>
              <p className="text-gray-500 text-sm">{card.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Energy Source Composition</CardTitle>
          </CardHeader>
          <CardContent>
            <AnomalyPie
              renewable={Number(anomalyData.renewable)}
              nonRenewable={Number(anomalyData.non_renewable)}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle>Energy Anomaly Trends</CardTitle>
              <select
                value={chartMetric}
                onChange={(e) => setChartMetric(e.target.value)}
                className="border border-gray-300 rounded-md px-3 py-1 text-sm shadow-sm"
              >
                <option value="energy_consumed_mwh">Energy Consumption (MWh)</option>
                <option value="energy_generated_mwh">Energy Generation (MWh)</option>
              </select>
            </div>
          </CardHeader>
          <CardContent>
            {plotData.length > 0 ? (
              <ResponsiveContainer width="100%" height={350}>
                <LineChart data={plotData} margin={{ top: 10, right: 30, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
  dataKey="date"
  tickFormatter={(d) => {
    try {
      const date = new Date(d);
      // Format to "1 May", "5 May", etc.
      return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
      });
    } catch {
      return d;
    }
  }}
  minTickGap={20} // avoids overlapping
  angle={0}
  tick={{ fontSize: 12 }}
/>

                  <YAxis
                    label={{
                      value:
                        chartMetric === "energy_consumed_mwh"
                          ? "Energy Consumed (MWh)"
                          : "Energy Generated (MWh)",
                      angle: -90,
                      position: "insideLeft",
                      style: { textAnchor: "middle" },
                    }}
                  />
                  <Tooltip
                    labelFormatter={(d) =>
                      new Date(d).toLocaleDateString("en-IN")
                    }
                    formatter={tooltipFormatter}
                  />
                  <Line
                    type="monotone"
                    dataKey={chartMetric}
                    stroke="#2563EB"
                    strokeWidth={2}
                    dot={{ r: 2 }}
                    activeDot={{ r: 5 }}
                  />
                  <Scatter
                    dataKey="value"
                    data={plotData.filter((p) => p.anomaly)}
                    fill="red"
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-gray-500 text-center mt-4">
                ⚠️ No time-series data available for this city.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Heatmap */}
      <Card>
        <CardHeader>
          <CardTitle>📊 City-wise Anomaly Heatmap</CardTitle>
        </CardHeader>
        <CardContent>
          <AnomalyHeatmap data={anomalyData.heatmap || []} />
        </CardContent>
      </Card>

      {/* AI */}
      {aiInsight && (
        <Card>
          <CardHeader>
            <CardTitle>🤖 Gemini AI Insights</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="whitespace-pre-wrap text-gray-700">{aiInsight}</pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
