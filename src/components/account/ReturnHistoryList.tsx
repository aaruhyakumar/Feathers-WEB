"use client";

import React, { useState } from "react";
import { ChevronDown, Package } from "lucide-react";
import { formatINR } from "@/data/products";
import { ReturnStatusTimeline } from "./ReturnStatusTimeline";

type ReturnStatus =
  | "requested"
  | "approved"
  | "rejected"
  | "refunded_restocked";

interface ReturnItem {
  id: string;
  status: ReturnStatus;
  reason: string;
  refundAmountPaise: number;
  createdAt: string;
  updatedAt?: string;
  adminNote?: string | null;
}

interface ReturnHistoryListProps {
  returns: ReturnItem[];
  expandable?: boolean;
  onReturnClick?: (returnId: string) => void;
}

const STATUS_BADGES = {
  requested: {
    label: "Pending review",
    bgColor: "bg-slate-100",
    textColor: "text-slate-700",
    borderColor: "border-slate-200",
  },
  approved: {
    label: "Approved",
    bgColor: "bg-blue-100",
    textColor: "text-blue-700",
    borderColor: "border-blue-200",
  },
  rejected: {
    label: "Rejected",
    bgColor: "bg-red-100",
    textColor: "text-red-700",
    borderColor: "border-red-200",
  },
  refunded_restocked: {
    label: "Completed",
    bgColor: "bg-emerald-100",
    textColor: "text-emerald-700",
    borderColor: "border-emerald-200",
  },
};

export function ReturnHistoryList({
  returns,
  expandable = true,
  onReturnClick,
}: ReturnHistoryListProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    returns.length === 1 ? returns[0].id : null
  );

  if (returns.length === 0) {
    return (
      <div className="border-t border-black/15 pt-4 space-y-2">
        <span className="type-label text-black/60 block">Return history</span>
        <div className="rounded-2xl border border-black/10 bg-black/[0.02] p-6 text-center">
          <Package size={24} className="mx-auto mb-2 text-black/30" />
          <p className="text-[13px] text-black/60">
            No return requests for this order
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="border-t border-black/15 pt-4 space-y-2">
      <span className="type-label text-black/60 block">
        Return history ({returns.length})
      </span>

      <div className="divide-y divide-black/10 border border-black/15 rounded-2xl overflow-hidden bg-white">
        {returns.map((ret) => {
          const badge = STATUS_BADGES[ret.status];
          const isExpanded = expandable && expandedId === ret.id;

          return (
            <div key={ret.id}>
              {/* Return Item Header */}
              <button
                type="button"
                onClick={() => {
                  if (expandable) {
                    setExpandedId(isExpanded ? null : ret.id);
                  }
                  onReturnClick?.(ret.id);
                }}
                className={`w-full px-5 py-4 flex items-center justify-between gap-3 hover:bg-black/[0.02] transition-colors ${
                  !expandable ? "cursor-default" : ""
                }`}
              >
                <div className="flex-1 text-left space-y-1.5">
                  {/* Return Reference & Status */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-[13px] font-semibold text-black">
                      Return Request {ret.id.substring(0, 8).toUpperCase()}
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold ${badge.bgColor} ${badge.textColor} ${badge.borderColor}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  {/* Reason & Amount */}
                  <div className="text-[12px] text-black/60 space-y-1">
                    <div>
                      <strong>Reason:</strong> {ret.reason}
                    </div>
                    <div>
                      <strong>Refund:</strong>{" "}
                      {formatINR(Math.round(ret.refundAmountPaise / 100))}
                    </div>
                    <div className="text-black/50">
                      {new Date(ret.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </div>
                  </div>
                </div>

                {/* Expand Icon */}
                {expandable && (
                  <div className="shrink-0">
                    <ChevronDown
                      size={18}
                      className={`text-black/40 transition-transform ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                    />
                  </div>
                )}
              </button>

              {/* Expanded Details */}
              {isExpanded && expandable && (
                <div className="border-t border-black/10 px-5 py-4 bg-black/[0.01] space-y-4">
                  <ReturnStatusTimeline
                    status={ret.status}
                    createdAt={ret.createdAt}
                    updatedAt={ret.updatedAt}
                    adminNote={ret.adminNote}
                    refundAmountPaise={ret.refundAmountPaise}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
