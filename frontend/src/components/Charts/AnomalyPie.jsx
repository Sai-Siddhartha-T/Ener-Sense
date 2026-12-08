// frontend/src/components/Charts/AnomalyPie.jsx
import React from "react";
import { PieChart, Pie, Cell, Tooltip, Legend } from "recharts";

const COLORS = ['#f76260', '#22c55e'];

export default function AnomalyPie({ renewable = 0, nonRenewable = 0 }) {
  const total = (renewable || 0) + (nonRenewable || 0);
  const percRenew = total > 0 ? ((renewable / total) * 100).toFixed(1) : "0.0";
  const data = [
    { name: "Non-renewable", value: nonRenewable },
    { name: "Renewable", value: renewable }
  ];

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
      <PieChart width={320} height={250}>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          outerRadius={80}
          innerRadius={40}
          dataKey="value"
          label={(entry) => `${entry.name} (${entry.value ? Math.round(entry.value) : 0})`}
        >
          {data.map((entry, idx) => (
            <Cell key={`c-${idx}`} fill={COLORS[idx % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip formatter={(v) => `${Number(v).toLocaleString()} MWh`} />
        <Legend verticalAlign="bottom" height={36} />
      </PieChart>
      <div>
        <div style={{ fontWeight: 700, fontSize: 16 }}>Renewable Share</div>
        <div style={{ color: "#16a34a", fontWeight: 700 }}>{percRenew}%</div>
        <div style={{ marginTop: 8, color: "#6b7280" }}>
          Renewable: {Number(renewable).toLocaleString()} MWh
        </div>
        <div style={{ color: "#ef4444" }}>
          Non-renewable: {Number(nonRenewable).toLocaleString()} MWh
        </div>
      </div>
    </div>
  );
}
