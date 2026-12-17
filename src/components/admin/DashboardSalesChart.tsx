"use client";

import React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardChartPoint } from "@/lib/api/types";
import { formatInr, formatInrWhole } from "@/lib/format";

interface DashboardSalesChartProps {
  data: DashboardChartPoint[];
  variant?: "area" | "bar";
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: DashboardChartPoint }>;
  label?: string;
}

function ChartTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;

  return (
    <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-3.5 py-2.5 shadow-md text-xs">
      <div className="font-semibold text-[var(--admin-text)] mb-1">{label}</div>
      <div className="flex items-center justify-between gap-4 text-[var(--admin-text)]">
        <span className="text-[var(--admin-secondary)]">Paid Revenue</span>
        <span className="font-bold tabular-nums">
          {formatInr(point.revenuePaise)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 mt-0.5 text-[var(--admin-text)]">
        <span className="text-[var(--admin-secondary)]">Orders</span>
        <span className="font-semibold tabular-nums">{point.orders}</span>
      </div>
    </div>
  );
}

export default function DashboardSalesChart({
  data,
  variant = "area",
}: DashboardSalesChartProps) {
  const formatYAxis = (paise: number) => {
    if (paise === 0) return "₹0";
    const rs = paise / 100;
    if (rs >= 100000) return `₹${(rs / 100000).toFixed(1)}L`;
    if (rs >= 1000) return `₹${Math.round(rs / 1000)}k`;
    return formatInrWhole(paise);
  };

  return (
    <div className="h-[260px] w-full" aria-label="Sales overview chart">
      <ResponsiveContainer width="100%" height={260} minWidth={0}>
        {variant === "bar" ? (
          <BarChart
            data={data}
            margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="var(--admin-border)"
            />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "var(--admin-muted)", fontSize: 11 }}
              interval={data.length > 15 ? 4 : 0}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              width={60}
              tickFormatter={formatYAxis}
              tick={{ fill: "var(--admin-muted)", fontSize: 11 }}
            />
            <Tooltip
              cursor={{ fill: "rgba(212, 237, 145, 0.24)" }}
              content={<ChartTooltip />}
            />
            <Bar
              dataKey="revenuePaise"
              fill="#D4ED91"
              stroke="#161B19"
              strokeWidth={1}
              radius={[6, 6, 0, 0]}
              maxBarSize={34}
            />
          </BarChart>
        ) : (
          <AreaChart
            data={data}
            margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id="feathersCitrusFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#D4ED91" stopOpacity={0.55} />
                <stop offset="95%" stopColor="#D4ED91" stopOpacity={0.04} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="var(--admin-border)"
            />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "var(--admin-muted)", fontSize: 11 }}
              interval={data.length > 15 ? 4 : 0}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              width={60}
              tickFormatter={formatYAxis}
              tick={{ fill: "var(--admin-muted)", fontSize: 11 }}
            />
            <Tooltip
              cursor={{ stroke: "#161B19", strokeOpacity: 0.2, strokeWidth: 1 }}
              content={<ChartTooltip />}
            />
            <Area
              type="monotone"
              dataKey="revenuePaise"
              stroke="#161B19"
              strokeWidth={2}
              fill="url(#feathersCitrusFill)"
              activeDot={{ r: 5, fill: "#D4ED91", stroke: "#161B19", strokeWidth: 2 }}
            />
          </AreaChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
