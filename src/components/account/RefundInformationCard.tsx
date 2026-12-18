"use client";

import React from "react";
import { AlertCircle, CheckCircle, Clock } from "lucide-react";
import { formatINR } from "@/data/products";

type ReturnStatus =
  | "requested"
  | "approved"
  | "rejected"
  | "refunded_restocked";

interface RefundInformationCardProps {
  returnRequest: {
    id: string;
    status: ReturnStatus;
    refundAmountPaise: number;
    createdAt: string;
    updatedAt?: string;
  };
  orderTotalPaise: number;
  orderDiscountPaise?: number;
}

interface StatusInfo {
  label: string;
  icon: React.ReactNode;
  bgColor: string;
  textColor: string;
  borderColor: string;
  confirmationText: string;
  estimationNote: string;
}

const STATUS_INFO: Record<ReturnStatus, StatusInfo> = {
  requested: {
    label: "Refund pending review",
    icon: <Clock size={18} />,
    bgColor: "bg-slate-50",
    textColor: "text-slate-900",
    borderColor: "border-slate-200",
    confirmationText:
      "Estimated refund amount. Final amount will be confirmed upon approval.",
    estimationNote: "Estimated",
  },
  approved: {
    label: "Refund approved",
    icon: <Clock size={18} />,
    bgColor: "bg-blue-50",
    textColor: "text-blue-900",
    borderColor: "border-blue-200",
    confirmationText:
      "Refund has been approved and will be processed after item inspection.",
    estimationNote: "Approved",
  },
  rejected: {
    label: "Return not approved",
    icon: <AlertCircle size={18} />,
    bgColor: "bg-red-50",
    textColor: "text-red-900",
    borderColor: "border-red-200",
    confirmationText:
      "Your return request was not approved. No refund will be issued.",
    estimationNote: "Not eligible",
  },
  refunded_restocked: {
    label: "Refund completed",
    icon: <CheckCircle size={18} />,
    bgColor: "bg-emerald-50",
    textColor: "text-emerald-900",
    borderColor: "border-emerald-200",
    confirmationText:
      "Refund has been successfully processed and sent to your original payment method.",
    estimationNote: "Confirmed",
  },
};

export function RefundInformationCard({
  returnRequest,
  orderTotalPaise,
  orderDiscountPaise = 0,
}: RefundInformationCardProps) {
  const statusInfo = STATUS_INFO[returnRequest.status];
  const refundAmount = returnRequest.refundAmountPaise;
  const isConfirmed = returnRequest.status === "refunded_restocked";
  const isRejected = returnRequest.status === "rejected";

  const updatedDate = returnRequest.updatedAt
    ? new Date(returnRequest.updatedAt)
    : new Date(returnRequest.createdAt);

  const formatDate = (date: Date) => {
    return date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="border-t border-black/15 pt-4 space-y-3">
      <span className="type-label text-black/60 block">Refund information</span>

      <div
        className={`rounded-2xl border ${statusInfo.borderColor} ${statusInfo.bgColor} p-5 space-y-4`}
      >
        {/* Status Header */}
        <div className="flex items-start gap-3">
          <div className={statusInfo.textColor}>{statusInfo.icon}</div>
          <div className="flex-1">
            <h3 className={`font-semibold text-[15px] ${statusInfo.textColor}`}>
              {statusInfo.label}
            </h3>
            <p className={`text-[12px] mt-1 ${statusInfo.textColor}/75`}>
              {statusInfo.confirmationText}
            </p>
          </div>
        </div>

        {/* Amount Breakdown */}
        <div className="border-t border-black/10 pt-4 space-y-2.5">
          <div className="text-[13px] font-semibold text-black/60 uppercase">
            Amount breakdown
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-[13px]">
              <span className={`${statusInfo.textColor}/70`}>Original order total</span>
              <span className={`font-semibold ${statusInfo.textColor}`}>
                {formatINR(Math.round(orderTotalPaise / 100))}
              </span>
            </div>

            {orderDiscountPaise > 0 && (
              <div className="flex justify-between text-[13px]">
                <span className={`${statusInfo.textColor}/70`}>Discount applied</span>
                <span className={`font-semibold ${statusInfo.textColor}`}>
                  −{formatINR(Math.round(orderDiscountPaise / 100))}
                </span>
              </div>
            )}

            {/* Deductions note (placeholder for future) */}
            {/* Uncomment when backend supports deductions */}
            {/* <div className="flex justify-between text-[13px]">
              <span className={`${statusInfo.textColor}/70`}>Deductions (if any)</span>
              <span className={`font-semibold ${statusInfo.textColor}`}>None</span>
            </div> */}

            <div className="border-t border-black/10 pt-2 flex justify-between">
              <div className="flex-1">
                <div className={`text-[13px] font-semibold ${statusInfo.textColor}`}>
                  Refund amount
                </div>
                <div className={`text-[11px] mt-0.5 ${statusInfo.textColor}/60`}>
                  {statusInfo.estimationNote}
                </div>
              </div>
              <div className={`text-[18px] font-bold ${statusInfo.textColor}`}>
                {formatINR(Math.round(refundAmount / 100))}
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-black/10 pt-4 space-y-3">
          <div className="grid grid-cols-2 gap-4 text-[12px]">
            <div>
              <span className={`block ${statusInfo.textColor}/60`}>Refund method</span>
              <span className={`font-semibold ${statusInfo.textColor} mt-1 block`}>
                Original payment method
              </span>
            </div>

            <div>
              <span className={`block ${statusInfo.textColor}/60`}>Processing time</span>
              <span className={`font-semibold ${statusInfo.textColor} mt-1 block`}>
                {isRejected ? "N/A" : "5-7 business days"}
              </span>
            </div>
          </div>

          {isConfirmed && (
            <div>
              <span className={`block text-[12px] ${statusInfo.textColor}/60`}>
                Refunded on
              </span>
              <span className={`font-semibold ${statusInfo.textColor} mt-1 block text-[13px]`}>
                {formatDate(updatedDate)}
              </span>
            </div>
          )}
        </div>

        {/* Important Notes by Status */}
        {!isRejected && !isConfirmed && (
          <div className="border-t border-black/10 pt-3">
            <p className={`text-[12px] ${statusInfo.textColor}/75`}>
              Refund amount is an estimate. If your return is approved, the final
              refund will be confirmed after we receive and inspect your items.
            </p>
          </div>
        )}

        {isConfirmed && (
          <div className="border-t border-black/10 pt-3 space-y-2">
            <p className={`text-[12px] ${statusInfo.textColor}/75`}>
              Your refund has been sent to your original payment method. Processing
              time depends on your bank or payment provider.
            </p>
            <p className={`text-[12px] ${statusInfo.textColor}/75`}>
              If you haven&apos;t received it within 10 business days, please contact us
              with your order and refund reference.
            </p>
          </div>
        )}

        {isRejected && (
          <div className="border-t border-black/10 pt-3">
            <p className={`text-[12px] ${statusInfo.textColor}/75`}>
              Your return was not approved for refund. If you believe this is an
              error, please contact our support team for further assistance.
            </p>
          </div>
        )}
      </div>

      {/* Information Banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-start gap-2 text-[12px] text-blue-800">
        <AlertCircle size={14} className="shrink-0 mt-0.5" />
        <span>
          Refund amounts shown here are estimates until your return is fully
          processed. Any applicable deductions will be deducted from the final
          refund amount.
        </span>
      </div>
    </div>
  );
}
