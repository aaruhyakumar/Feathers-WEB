import type {
  DashboardChartPoint,
  DashboardChartRange,
  DashboardStatMetric,
} from "@/lib/api/types";

/** India Standard Time (Asia/Kolkata, UTC+05:30, no DST). */
export const IST_OFFSET_MS = 330 * 60_000;
export const DAY_MS = 86_400_000;

const MONTH_SHORT_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function getIstDateParts(ms: number): {
  year: number;
  month: number;
  day: number;
  hour: number;
} {
  const shifted = new Date(ms + IST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
  };
}

/** Returns the UTC epoch ms corresponding to 00:00:00.000 IST on the given timestamp's IST calendar date. */
export function getStartOfIstDayMs(ms: number): number {
  const { year, month, day } = getIstDateParts(ms);
  return Date.UTC(year, month, day) - IST_OFFSET_MS;
}

export function formatIstDateString(dayStartMs: number): string {
  const { year, month, day } = getIstDateParts(dayStartMs);
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function formatIstDayLabel(dayStartMs: number): string {
  const { month, day } = getIstDateParts(dayStartMs);
  return `${String(day).padStart(2, "0")} ${MONTH_SHORT_NAMES[month]}`;
}

/**
 * Flow metric comparing today's IST count/amount against yesterday's IST count/amount.
 * Avoids dividing by zero or fabricating +100% when yesterday had zero baseline activity.
 */
export function buildFlowMetric(
  value: number,
  yesterdayValue: number
): DashboardStatMetric {
  if (yesterdayValue === 0) {
    return {
      value,
      yesterdayValue: 0,
      deltaPercent: value === 0 ? 0 : null,
      trend: "flat",
      comparisonLabel:
        value === 0 ? "Same as yesterday" : "No prior-day baseline",
    };
  }

  const delta = Math.round(((value - yesterdayValue) / yesterdayValue) * 100);
  return {
    value,
    yesterdayValue,
    deltaPercent: delta,
    trend: delta > 0 ? "up" : delta < 0 ? "down" : "flat",
    comparisonLabel: "vs yesterday",
  };
}

/**
 * Snapshot metric for live operational queues/stock counts without historical snapshots.
 */
export function buildSnapshotMetric(
  value: number,
  comparisonLabel: string
): DashboardStatMetric {
  return {
    value,
    yesterdayValue: null,
    deltaPercent: null,
    trend: "flat",
    comparisonLabel,
  };
}

export interface ChartOrderInput {
  createdAtMs: number;
  totalPaise: number;
  isRecognizedOrder: boolean;
  isRecognizedRevenue: boolean;
}

const DAY_BUCKETS: ReadonlyArray<{ label: string; startHr: number; endHr: number }> =
  [
    { label: "00–04", startHr: 0, endHr: 4 },
    { label: "04–08", startHr: 4, endHr: 8 },
    { label: "08–12", startHr: 8, endHr: 12 },
    { label: "12–16", startHr: 12, endHr: 16 },
    { label: "16–20", startHr: 16, endHr: 20 },
    { label: "20–24", startHr: 20, endHr: 24 },
  ];

/**
 * Builds consistent IST chart series:
 * - "day": current IST 24h day [startOfTodayMs, startOfTodayMs + DAY_MS) across 6 4-hour IST slots.
 * - "week": trailing 7 IST calendar days ending Today.
 * - "month": trailing 30 IST calendar days ending Today.
 */
export function buildIstSalesChartSeries(
  orders: readonly ChartOrderInput[],
  range: DashboardChartRange,
  startOfTodayMs: number
): DashboardChartPoint[] {
  if (range === "day") {
    const endOfTodayMs = startOfTodayMs + DAY_MS;
    const points: DashboardChartPoint[] = DAY_BUCKETS.map((b) => ({
      label: b.label,
      revenuePaise: 0,
      orders: 0,
    }));

    for (const o of orders) {
      if (o.createdAtMs < startOfTodayMs || o.createdAtMs >= endOfTodayMs) {
        continue;
      }
      if (!o.isRecognizedOrder) continue;
      const { hour } = getIstDateParts(o.createdAtMs);
      const bucketIdx = Math.min(5, Math.max(0, Math.floor(hour / 4)));
      points[bucketIdx].orders += 1;
      if (o.isRecognizedRevenue) {
        points[bucketIdx].revenuePaise += o.totalPaise;
      }
    }
    return points;
  }

  const days = range === "week" ? 7 : 30;
  return Array.from({ length: days }, (_, idx) => {
    const offset = days - 1 - idx;
    const bucketStart = startOfTodayMs - offset * DAY_MS;
    const bucketEnd = bucketStart + DAY_MS;
    let revenuePaise = 0;
    let orderCount = 0;

    for (const o of orders) {
      if (o.createdAtMs < bucketStart || o.createdAtMs >= bucketEnd) continue;
      if (!o.isRecognizedOrder) continue;
      orderCount += 1;
      if (o.isRecognizedRevenue) {
        revenuePaise += o.totalPaise;
      }
    }

    return {
      label: offset === 0 ? "Today" : formatIstDayLabel(bucketStart),
      revenuePaise,
      orders: orderCount,
    };
  });
}
