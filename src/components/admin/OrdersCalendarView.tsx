"use client";

import React, { useMemo, useState } from "react";
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, Info } from "lucide-react";
import type { Order } from "@/lib/api/types";
import { formatInr } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";

interface CalendarEvent {
  id: string;
  date: Date;
  kind: "placed" | "shipped" | "delivered";
  order: Order;
}

interface OrdersCalendarViewProps {
  orders: Order[];
  onSelectOrder: (order: Order) => void;
}

const EVENT_TONE: Record<CalendarEvent["kind"], string> = {
  placed:
    "bg-[var(--admin-blue-bg)] text-[var(--admin-blue)] border-[var(--admin-blue-border)]",
  shipped:
    "bg-[var(--admin-amber-bg)] text-[var(--admin-amber)] border-[var(--admin-amber-border)]",
  delivered:
    "bg-[var(--admin-green-bg)] text-[var(--admin-green)] border-[var(--admin-green-border)]",
};

export function OrdersCalendarView({
  orders,
  onSelectOrder,
}: OrdersCalendarViewProps) {
  const initialAnchor = useMemo(() => {
    if (orders.length === 0) return new Date();
    const sorted = [...orders].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    const d = new Date(sorted[0].createdAt);
    return Number.isNaN(d.getTime()) ? new Date() : d;
  }, [orders]);

  const [mode, setMode] = useState<"month" | "week">("month");
  const [cursorDate, setCursorDate] = useState<Date>(initialAnchor);

  const events = useMemo<CalendarEvent[]>(() => {
    const out: CalendarEvent[] = [];
    for (const o of orders) {
      const created = new Date(o.createdAt);
      if (!Number.isNaN(created.getTime())) {
        out.push({ id: `${o.id}-placed`, date: created, kind: "placed", order: o });
      }
      if (o.shipment.shippedAt) {
        const shipped = new Date(o.shipment.shippedAt);
        if (!Number.isNaN(shipped.getTime())) {
          out.push({ id: `${o.id}-shipped`, date: shipped, kind: "shipped", order: o });
        }
      }
      if (o.shipment.deliveredAt) {
        const delivered = new Date(o.shipment.deliveredAt);
        if (!Number.isNaN(delivered.getTime())) {
          out.push({
            id: `${o.id}-delivered`,
            date: delivered,
            kind: "delivered",
            order: o,
          });
        }
      }
    }
    return out;
  }, [orders]);

  const days = useMemo(() => {
    if (mode === "week") {
      const start = startOfWeek(cursorDate, { weekStartsOn: 1 });
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const start = startOfWeek(startOfMonth(cursorDate), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(cursorDate), { weekStartsOn: 1 });
    const list: Date[] = [];
    let d = start;
    while (d <= end) {
      list.push(d);
      d = addDays(d, 1);
    }
    return list;
  }, [cursorDate, mode]);

  const stepBackward = () =>
    setCursorDate((d) => (mode === "week" ? addDays(d, -7) : subMonths(d, 1)));
  const stepForward = () =>
    setCursorDate((d) => (mode === "week" ? addDays(d, 7) : addMonths(d, 1)));

  return (
    <div className="space-y-3">
      {/* Honest Dependency Notice */}
      <div className="rounded-xl border border-[var(--admin-blue-border)] bg-[var(--admin-blue-bg)] px-4 py-2.5 text-xs text-[var(--admin-blue)] flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
        <span>
          Calendar displays verified order timestamps (Placed, Shipped, Delivered) from loaded orders. Planned courier pickup slots and custom stringing SLA deadlines are unavailable until scheduling fields are added to the order schema.
        </span>
      </div>

      {/* Calendar Controls */}
      <div className="admin-card p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarDays
              className="w-4 h-4 text-[var(--admin-secondary)]"
              strokeWidth={1.75}
            />
            <h2 className="text-base font-semibold text-[var(--admin-text)]">
              {mode === "week"
                ? `Week of ${format(days[0], "dd MMM yyyy")}`
                : format(cursorDate, "MMMM yyyy")}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden sm:flex items-center gap-2 text-[11px] text-[var(--admin-secondary)] mr-2">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#1E3B7A]" /> Placed
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#75420E]" /> Shipped
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#125641]" /> Delivered
              </span>
            </div>

            <SegmentedControl
              ariaLabel="Calendar range"
              size="sm"
              value={mode}
              onChange={setMode}
              options={[
                { value: "week", label: "Week" },
                { value: "month", label: "Month" },
              ]}
            />

            <Button type="button" variant="outline" size="sm" onClick={stepBackward}>
              <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCursorDate(initialAnchor)}
            >
              Latest
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={stepForward}>
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </Button>
          </div>
        </div>

        {/* Grid Header */}
        <div className="overflow-x-auto">
          <div className="min-w-[700px]">
            <div className="grid grid-cols-7 border-b border-[var(--admin-border)] pb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--admin-muted)]">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((dayName) => (
                <div key={dayName} className="px-2">
                  {dayName}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-[var(--admin-border)] border-x border-b border-[var(--admin-border)] rounded-b-xl overflow-hidden">
              {days.map((day) => {
                const dayEvents = events.filter((ev) => isSameDay(ev.date, day));
                const inMonth = mode === "week" || isSameMonth(day, cursorDate);

                return (
                  <div
                    key={day.toISOString()}
                    className={`min-h-[112px] p-2 space-y-1.5 ${
                      inMonth
                        ? "bg-[var(--admin-card)]"
                        : "bg-[var(--admin-card-subtle)]/55 text-[var(--admin-muted)]"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums">
                      <span>{format(day, "d")}</span>
                      {dayEvents.length > 0 && (
                        <span className="text-[10px] text-[var(--admin-muted)]">
                          {dayEvents.length}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1">
                      {dayEvents.slice(0, 3).map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => onSelectOrder(ev.order)}
                          className={`w-full text-left px-2 py-1 rounded-md border text-[10px] font-medium truncate transition-opacity hover:opacity-85 ${EVENT_TONE[ev.kind]}`}
                          title={`${ev.order.orderNumber} (${ev.kind}) — ${formatInr(ev.order.totalPaise)}`}
                        >
                          <span className="font-semibold">{ev.order.orderNumber}</span>{" "}
                          · {ev.kind}
                        </button>
                      ))}
                      {dayEvents.length > 3 && (
                        <div className="text-[10px] text-[var(--admin-muted)] px-1">
                          +{dayEvents.length - 3} more
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
