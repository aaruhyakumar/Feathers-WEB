"use client";

import React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatInr, formatInrWhole } from "@/lib/format";

interface ReportsChartsProps {
  salesByDay: Array<{ date: string; revenuePaise: number; orders: number }>;
  salesByCategory: Array<{ category: string; revenuePaise: number; units: number }>;
  salesByPaymentMethod?: Array<{ method: string; revenuePaise: number; orders: number }>;
}

const DONUT_COLORS = ["#D4ED91", "#C5D6FA", "#B8E0D2", "#F6D4AE", "#DCD1F5"];

export default function ReportsCharts({
  salesByDay,
  salesByCategory,
  salesByPaymentMethod = [],
}: ReportsChartsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Primary Trend Area Chart */}
      <div className="admin-card p-5 lg:col-span-7">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="admin-h3">Revenue Trend</h3>
            <p className="text-[11px] text-[var(--admin-muted)]">
              Daily gross sales across the selected period
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--admin-secondary)]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D4ED91] border border-[#161B19]" />
            Gross Revenue
          </span>
        </div>
        <div className="h-[250px]">
          <ResponsiveContainer width="100%" height={250} minWidth={0}>
            <AreaChart
              data={salesByDay}
              margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="reportsCitrusFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#D4ED91" stopOpacity={0.65} />
                  <stop offset="95%" stopColor="#D4ED91" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--admin-border)"
              />
              <XAxis
                dataKey="date"
                tick={{ fill: "var(--admin-muted)", fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: "var(--admin-border)" }}
              />
              <YAxis
                tick={{ fill: "var(--admin-muted)", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => formatInrWhole(Number(v))}
                width={78}
              />
              <Tooltip
                formatter={(v) => [formatInr(Number(v)), "Revenue"]}
                contentStyle={{
                  backgroundColor: "var(--admin-card)",
                  borderColor: "var(--admin-border)",
                  color: "var(--admin-text)",
                  borderRadius: "12px",
                  fontSize: "12px",
                }}
              />
              <Area
                type="monotone"
                dataKey="revenuePaise"
                stroke="#161B19"
                strokeWidth={2}
                fill="url(#reportsCitrusFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Category Breakdown Bar Chart */}
      <div className="admin-card p-5 lg:col-span-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="admin-h3">Revenue by Category</h3>
            <p className="text-[11px] text-[var(--admin-muted)]">
              Merchandise performance split
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--admin-secondary)]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#C5D6FA] border border-[#161B19]" />
            Category Total
          </span>
        </div>
        <div className="h-[250px]">
          <ResponsiveContainer width="100%" height={250} minWidth={0}>
            <BarChart
              data={salesByCategory}
              margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--admin-border)"
              />
              <XAxis
                dataKey="category"
                tick={{ fill: "var(--admin-muted)", fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: "var(--admin-border)" }}
              />
              <YAxis
                tick={{ fill: "var(--admin-muted)", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => formatInrWhole(Number(v))}
                width={74}
              />
              <Tooltip
                formatter={(v) => [formatInr(Number(v)), "Revenue"]}
                contentStyle={{
                  backgroundColor: "var(--admin-card)",
                  borderColor: "var(--admin-border)",
                  color: "var(--admin-text)",
                  borderRadius: "12px",
                  fontSize: "12px",
                }}
              />
              <Bar
                dataKey="revenuePaise"
                fill="#C5D6FA"
                stroke="#161B19"
                strokeWidth={1}
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Payment Mix Donut (when provided) */}
      {salesByPaymentMethod.length > 0 && (
        <div className="admin-card p-5 lg:col-span-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-4 h-[190px]">
              <ResponsiveContainer width="100%" height={190} minWidth={0}>
                <PieChart>
                  <Pie
                    data={salesByPaymentMethod}
                    dataKey="revenuePaise"
                    nameKey="method"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={2}
                    stroke="var(--admin-card)"
                    strokeWidth={2}
                  >
                    {salesByPaymentMethod.map((entry, idx) => (
                      <Cell
                        key={entry.method}
                        fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v) => [formatInr(Number(v)), "Revenue"]}
                    contentStyle={{
                      backgroundColor: "var(--admin-card)",
                      borderColor: "var(--admin-border)",
                      color: "var(--admin-text)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="md:col-span-8 space-y-2.5">
              <div>
                <h3 className="admin-h3">Payment Method Distribution</h3>
                <p className="text-[11px] text-[var(--admin-muted)]">
                  Order share and gross revenue per payment channel
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                {salesByPaymentMethod.map((m, idx) => (
                  <div
                    key={m.method}
                    className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-3 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-black/20"
                        style={{
                          backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length],
                        }}
                      />
                      <div className="min-w-0">
                        <div className="font-semibold uppercase truncate">
                          {m.method}
                        </div>
                        <div className="text-[11px] text-[var(--admin-muted)] tabular-nums">
                          {m.orders} orders
                        </div>
                      </div>
                    </div>
                    <span className="font-semibold tabular-nums">
                      {formatInrWhole(m.revenuePaise)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
