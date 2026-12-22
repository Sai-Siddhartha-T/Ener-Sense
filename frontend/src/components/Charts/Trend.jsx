import {
  Area,
  AreaChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  Bar,
  BarChart,
} from "recharts";
import { useId } from "react";
import { fmt, gen, use } from "../Common";
export const energy = [
  [gen, "Generated", "#508eff"],
  [use, "Consumed", "#36d8dc"],
];
export default function Trend({
  rows,
  fields = energy,
  axis = "date",
  height = 246,
  bars = false,
}) {
  const id = useId().replace(/:/g, "");
  if (!rows?.some((r) => fields.some(([k]) => r[k] != null)))
    return <p>No validated readings for this chart.</p>;
  const Chart = bars ? BarChart : AreaChart;
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <Chart data={rows} margin={{ top: 12, right: 10, bottom: 4, left: 0 }}>
          <defs>
            {fields.map(([key, , color]) => (
              <linearGradient
                key={key}
                id={id + key}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={color} stopOpacity=".34" />
                <stop offset="100%" stopColor={color} stopOpacity=".015" />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid
            vertical={false}
            stroke="#283954"
            strokeDasharray="3 4"
          />
          <XAxis
            dataKey={axis}
            tickFormatter={(s) => (axis === "date" ? s.slice(5) : s)}
            tick={{ fontSize: 11, fill: "#94a9c2" }}
            minTickGap={15}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            width={58}
            tick={{ fontSize: 11, fill: "#94a9c2" }}
            domain={bars ? [0, "auto"] : ["auto", "auto"]}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            formatter={(n) => fmt(n)}
            contentStyle={{
              background: "#0b1525",
              border: "1px solid #354963",
              borderRadius: 10,
              fontSize: 12,
            }}
            cursor={{ fill: "#ffffff06" }}
          />
          <Legend
            iconType="circle"
            iconSize={7}
            wrapperStyle={{ fontSize: 12 }}
          />
          {fields.map(([key, name, color]) =>
            bars ? (
              <Bar
                key={key}
                dataKey={key}
                name={name}
                fill={color}
                radius={[4, 4, 0, 0]}
              />
            ) : (
              <Area
                key={key}
                dataKey={key}
                name={name}
                stroke={color}
                strokeWidth={2}
                dot={rows.length < 3 ? { r: 3 } : false}
                type="linear"
                fill={"url(#" + id + key + ")"}
                isAnimationActive={false}
              />
            ),
          )}
        </Chart>
      </ResponsiveContainer>
    </div>
  );
}
