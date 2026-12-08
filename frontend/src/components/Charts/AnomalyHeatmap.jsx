// frontend/src/components/Charts/AnomalyHeatmap.jsx
import React from "react";

function colorForCount(count, maxCount) {
  if (maxCount <= 0) return "#f0f0f0";
  const ratio = Math.min(1, count / maxCount);
  // interpolate from light yellow -> orange -> red
  const r = Math.round(255 * ratio);
  const g = Math.round(200 * (1 - ratio));
  const b = Math.round(100 * (1 - ratio));
  return `rgb(${r}, ${g}, ${b})`;
}

export default function AnomalyHeatmap({ data = [] }) {
  if (!data || data.length === 0) {
    return <div>No heatmap data</div>;
  }
  const maxCount = Math.max(...data.map(d => d.anomaly_count || 0));
  // sort alphabetically for a consistent grid
  const sorted = [...data].sort((a, b) => a.city.localeCompare(b.city));

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 12 }}>
        {sorted.map((d, i) => (
          <div key={d.city} style={{ background: colorForCount(d.anomaly_count, maxCount), padding: 12, borderRadius: 8, minHeight: 60 }}>
            <div style={{ fontWeight: 600 }}>{d.city}</div>
            <div style={{ fontSize: 20 }}>{d.anomaly_count}</div>
            <div style={{ color: "#444", fontSize: 12 }}>anomalies</div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 10, color: "#666", fontSize: 13 }}>
        Heat intensity = anomaly count (higher → more red)
      </div>
    </div>
  );
}
