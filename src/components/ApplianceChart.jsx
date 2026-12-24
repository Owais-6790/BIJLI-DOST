"use client";

import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

export default function ApplianceChart({ items }) {
  if (!Array.isArray(items) || items.length === 0) {
    return null;
  }

  const chartData = items.map((item) => ({
    name: item.name.length > 14 ? `${item.name.slice(0, 12)}…` : item.name,
    fullName: item.name,
    monthlyUnits: item.monthlyUnits,
  }));

  const chartHeight = Math.max(180, chartData.length * 42 + 24);

  return (
    <div className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm">
      <div className="flex items-center justify-between gap-2 mb-2">
        <h3 className="text-sm font-bold text-[#0f2147]">
          Estimated Monthly Units by Appliance
        </h3>
        <span className="text-[11px] text-slate-500">Highest to lowest</span>
      </div>
      <div style={{ height: `${chartHeight}px` }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
            <XAxis
              type="number"
              tick={{ fontSize: 11, fill: "#475569" }}
              axisLine={{ stroke: "#cbd5e1" }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={86}
              tick={{ fontSize: 11, fill: "#0f2147", fontWeight: 600 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              formatter={(value) => [`${value} est. units/mo`, "Estimated"]}
              labelFormatter={(_, payload) =>
                payload?.[0]?.payload?.fullName || ""
              }
              contentStyle={{
                borderRadius: "10px",
                border: "1px solid #e2e8f0",
                fontSize: "12px",
              }}
            />
            <Bar dataKey="monthlyUnits" radius={[0, 6, 6, 0]} maxBarSize={26}>
              {chartData.map((entry, idx) => (
                <Cell
                  key={`${entry.fullName}-${idx}`}
                  fill={idx === 0 ? "#f5a623" : "#0f2147"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
