"use client";

import React from "react";
import {
  AlertCircle,
  CheckCircle,
  Clock,
  Package,
  XCircle,
} from "lucide-react";

type ReturnStatus =
  | "requested"
  | "approved"
  | "rejected"
  | "refunded_restocked";

interface ReturnStatusTimelineProps {
  status: ReturnStatus;
  createdAt: string;
  updatedAt?: string;
  adminNote?: string | null;
  refundAmountPaise?: number;
}

interface StatusConfig {
  label: string;
  description: string;
  icon: React.ReactNode;
  color: "neutral" | "primary" | "success" | "error";
  bgColor: string;
  borderColor: string;
  textColor: string;
  iconColor: string;
}

const STATUS_CONFIG: Record<ReturnStatus, StatusConfig> = {
  requested: {
    label: "Return requested",
    description: "Your return request has been submitted and is awaiting review",
    icon: <Clock size={18} />,
    color: "neutral",
    bgColor: "bg-slate-50",
    borderColor: "border-slate-200",
    textColor: "text-slate-900",
    iconColor: "text-slate-600",
  },
  approved: {
    label: "Return approved",
    description: "Your return has been approved. Pickup will be scheduled shortly",
    icon: <CheckCircle size={18} />,
    color: "primary",
    bgColor: "bg-blue-50",
    borderColor: "border-blue-200",
    textColor: "text-blue-900",
    iconColor: "text-blue-600",
  },
  rejected: {
    label: "Return rejected",
    description:
      "Your return request could not be processed. Please contact us for details",
    icon: <XCircle size={18} />,
    color: "error",
    bgColor: "bg-red-50",
    borderColor: "border-red-200",
    textColor: "text-red-900",
    iconColor: "text-red-600",
  },
  refunded_restocked: {
    label: "Refund completed",
    description:
      "Your return has been processed and refund has been initiated to your original payment method",
    icon: <CheckCircle size={18} />,
    color: "success",
    bgColor: "bg-emerald-50",
    borderColor: "border-emerald-200",
    textColor: "text-emerald-900",
    iconColor: "text-emerald-600",
  },
};

export function ReturnStatusTimeline({
  status,
  createdAt,
  updatedAt,
  adminNote,
  refundAmountPaise,
}: ReturnStatusTimelineProps) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.requested;

  const createdDate = new Date(createdAt);
  const updatedDate = updatedAt ? new Date(updatedAt) : createdDate;

  const formatDate = (date: Date) => {
    return date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="border-t border-black/15 pt-4 space-y-3">
      <span className="type-label text-black/60 block">Return status</span>

      <div
        className={`rounded-2xl border ${config.borderColor} ${config.bgColor} p-5 space-y-3`}
      >
        {/* Status Header */}
        <div className="flex items-start gap-3">
          <div className={config.iconColor}>{config.icon}</div>
          <div className="flex-1">
            <h3 className={`font-semibold text-[15px] ${config.textColor}`}>
              {config.label}
            </h3>
            <p className={`text-[13px] mt-0.5 ${config.textColor}/75`}>
              {config.description}
            </p>
          </div>
        </div>

        {/* Timeline Details */}
        <div className="border-t border-black/10 pt-3 space-y-2">
          <div className="grid grid-cols-2 gap-3 text-[12px]">
            <div>
              <span className="text-black/50 block">Submitted</span>
              <span className={`font-semibold ${config.textColor}`}>
                {formatDate(createdDate)}
              </span>
              <span className="text-black/40 block text-[11px]">
                {formatTime(createdDate)}
              </span>
            </div>

            {createdDate.getTime() !== updatedDate.getTime() && (
              <div>
                <span className="text-black/50 block">Updated</span>
                <span className={`font-semibold ${config.textColor}`}>
                  {formatDate(updatedDate)}
                </span>
                <span className="text-black/40 block text-[11px]">
                  {formatTime(updatedDate)}
                </span>
              </div>
            )}

            {status === "refunded_restocked" && refundAmountPaise ? (
              <div>
                <span className="text-black/50 block">Refund amount</span>
                <span className={`font-semibold ${config.textColor}`}>
                  ₹{(refundAmountPaise / 100).toFixed(2)}
                </span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Admin Note Display (if present) */}
        {adminNote && adminNote.trim().length > 0 && (
          <div className="border-t border-black/10 pt-3">
            <div className="text-[12px] text-black/50 block mb-1.5">
              Staff notes
            </div>
            <p className={`text-[13px] ${config.textColor}/80 italic`}>
              &quot;{adminNote}&quot;
            </p>
          </div>
        )}

        {/* Status-Specific Additional Info */}
        {status === "rejected" && (
          <div className="border-t border-black/10 pt-3">
            <p className={`text-[12px] ${config.textColor}/70`}>
              If you believe this is an error, please contact our support team at{" "}
              <a
                href="mailto:support@feathersbadminton.in"
                className="underline hover:no-underline"
              >
                support@feathersbadminton.in
              </a>
            </p>
          </div>
        )}

        {status === "approved" && (
          <div className="border-t border-black/10 pt-3">
            <p className={`text-[12px] ${config.textColor}/70`}>
              We&apos;ll contact you within 24 hours to arrange pickup of your items.
              Ensure items are properly packed and ready.
            </p>
          </div>
        )}

        {status === "requested" && (
          <div className="border-t border-black/10 pt-3">
            <p className={`text-[12px] ${config.textColor}/70`}>
              Our team typically reviews requests within 24 business hours. You&apos;ll
              receive an email update once we&apos;ve made a decision.
            </p>
          </div>
        )}

        {status === "refunded_restocked" && (
          <div className="border-t border-black/10 pt-3 space-y-2">
            <p className={`text-[12px] ${config.textColor}/70`}>
              Your refund has been processed. It may take 5-7 business days to
              appear in your bank account, depending on your financial institution.
            </p>
            <p className={`text-[12px] ${config.textColor}/70`}>
              If you haven&apos;t received your refund within 10 business days, please
              contact us with your order number and transaction details.
            </p>
          </div>
        )}
      </div>

      {/* Timeline Steps (Visual) */}
      <div className="space-y-2 pt-2">
        <div className="text-[11px] text-black/50 uppercase font-mono">
          Potential stages
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(
            [
              {
                key: "requested",
                label: "Submitted",
                reached: ["requested", "approved", "rejected", "refunded_restocked"].includes(
                  status
                ),
              },
              {
                key: "approved",
                label: "Approved",
                reached: ["approved", "refunded_restocked"].includes(status),
              },
              {
                key: "pickup",
                label: "Pickup",
                reached: status === "refunded_restocked",
              },
              {
                key: "refunded_restocked",
                label: "Refunded",
                reached: status === "refunded_restocked",
              },
            ] as const
          ).map((stage) => (
            <div
              key={stage.key}
              className={`rounded-lg px-3 py-2 text-center text-[11px] font-semibold border ${
                stage.reached
                  ? "bg-black/5 border-black/15 text-black"
                  : "bg-white border-black/10 text-black/40"
              }`}
            >
              {stage.label}
              {stage.reached && <Package size={12} className="mx-auto mt-1" />}
            </div>
          ))}
        </div>
      </div>

      {/* Rejected Status - Retry Info */}
      {status === "rejected" && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 flex items-start gap-2 text-[12px] text-blue-800">
          <AlertCircle size={14} className="shrink-0 mt-0.5" />
          <span>
            You can submit a new return request if you believe additional
            information will help. Contact support for guidance.
          </span>
        </div>
      )}
    </div>
  );
}
