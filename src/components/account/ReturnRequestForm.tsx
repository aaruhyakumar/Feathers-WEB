"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertCircle, Check, ChevronLeft, Package } from "lucide-react";
import { formatINR } from "@/data/products";
import type { CustomerOrderDetail } from "./OrderTrackingView";

interface ReturnRequestFormProps {
  order: CustomerOrderDetail;
  onSubmitSuccess?: (result: {
    id: string;
    status: string;
    refundAmountPaise: number;
  }) => void;
  onSubmitError?: (error: string) => void;
}

type FormStep = "select" | "review" | "submitted";

const RETURN_REASONS = [
  { value: "size_doesnt_fit", label: "Size doesn't fit" },
  { value: "defective_damaged", label: "Defective or damaged" },
  { value: "changed_mind", label: "Changed mind / No longer needed" },
  { value: "wrong_item", label: "Wrong item received" },
  { value: "other", label: "Other reason" },
];

export function ReturnRequestForm({
  order,
  onSubmitSuccess,
  onSubmitError,
}: ReturnRequestFormProps) {
  const [step, setStep] = useState<FormStep>("select");
  const [selectedReason, setSelectedReason] = useState("size_doesnt_fit");
  const [customReason, setCustomReason] = useState("");
  const [comments, setComments] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    id: string;
    status: string;
    refundAmountPaise: number;
  } | null>(null);

  const handleSubmitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitError(null);

    // Build reason string
    let reasonText = "";
    if (selectedReason === "other") {
      reasonText = customReason.trim();
    } else {
      const reasonObj = RETURN_REASONS.find((r) => r.value === selectedReason);
      reasonText = reasonObj?.label || selectedReason;
      if (customReason.trim()) {
        reasonText += ` - ${customReason.trim()}`;
      }
    }

    if (reasonText.length < 5) {
      setError("Please provide a reason of at least 5 characters.");
      return;
    }

    if (reasonText.length > 400) {
      setError("Reason must be less than 400 characters.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/orders/return", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: order.orderNumber,
          contact: order.customerEmail,
          reason: reasonText,
        }),
      });

      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.returnRequest) {
        setSubmitError(json?.error || "Could not submit return request.");
        setStep("select");
        onSubmitError?.(json?.error || "Failed to submit return request");
        return;
      }

      const result = {
        id: json.returnRequest.id,
        status: json.returnRequest.status,
        refundAmountPaise: json.returnRequest.refundAmountPaise,
      };

      setSubmittedResult(result);
      setSubmitted(true);
      setStep("submitted");
      onSubmitSuccess?.(result);
    } catch (err) {
      setSubmitError("Network error while submitting return request.");
      setStep("select");
      onSubmitError?.("Network error while submitting return request.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted && submittedResult) {
    return (
      <div className="border-t border-black/15 pt-4 space-y-4">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4 flex items-start gap-3">
          <Check size={18} className="text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-emerald-900">
              Return request submitted
            </div>
            <div className="text-[13px] text-emerald-800 mt-1">
              We&apos;ve received your return request for {order.orderNumber}. Our team
              will review and schedule pickup shortly. Check your email for updates.
            </div>
          </div>
        </div>

        {submittedResult.refundAmountPaise > 0 && (
          <div className="border border-black/15 rounded-2xl p-4 space-y-2">
            <span className="type-label text-black/60 block">Refund amount</span>
            <div className="text-2xl font-bold text-black">
              {formatINR(Math.round(submittedResult.refundAmountPaise / 100))}
            </div>
            <p className="text-xs font-mono text-black/55">
              Once approved, refund will be credited to your original payment method
              within 5-7 business days.
            </p>
          </div>
        )}

        <div className="text-[13px] text-black/60 space-y-2">
          <p>
            <strong>What happens next?</strong>
          </p>
          <ul className="list-disc list-inside space-y-1">
            <li>Our team will review your request (1-2 business days)</li>
            <li>We&apos;ll schedule pickup for the returned items</li>
            <li>Upon receiving and inspecting the items, we&apos;ll process your refund</li>
          </ul>
        </div>

        <Link
          href="/policies/returns"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-black text-black hover:bg-black hover:text-white transition-colors type-label"
        >
          <span>View returns policy</span>
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmitReturn}
      className="border-t border-black/15 pt-4 space-y-5"
    >
      <div className="space-y-1">
        <h3 className="font-semibold text-[16px] text-black">
          Request 7-Day Return
        </h3>
        <p className="text-[13px] text-black/60">
          Select items, provide reason, and review before submitting. Our team will
          contact you within 24 hours to arrange pickup.
        </p>
      </div>

      {/* Error Messages */}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-2 text-[13px] font-medium text-red-800"
        >
          <AlertCircle size={15} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-2 text-[13px] font-medium text-red-800"
        >
          <AlertCircle size={15} className="shrink-0 mt-0.5" />
          <span>{submitError}</span>
        </div>
      )}

      {/* Return Eligibility & Policy Info */}
      <div className="bg-black/[0.02] border border-black/10 rounded-2xl p-4 space-y-2">
        <div className="text-[13px] text-black/70 space-y-1.5">
          <p className="font-semibold">Return eligibility</p>
          <ul className="text-[12.5px] space-y-1 list-disc list-inside text-black/60">
            <li>Orders must be delivered within the last 7 days</li>
            <li>Items must be in original condition with all packaging</li>
            <li>Custom-strung rackets are returnable but subject to inspection</li>
          </ul>
          <p className="text-[12px] pt-1">
            <Link
              href="/policies/returns"
              className="text-[#162332] hover:underline underline-offset-2 font-semibold"
            >
              Read full returns policy →
            </Link>
          </p>
        </div>
      </div>

      {/* Items Summary */}
      <div className="space-y-2">
        <label className="block text-[13px] font-medium text-black">
          Items in this order
        </label>
        <div className="border border-black/15 rounded-2xl overflow-hidden">
          {order.items.map((item, idx) => (
            <div
              key={item.id}
              className={`px-4 py-3 flex items-center justify-between gap-3 ${
                idx > 0 ? "border-t border-black/10" : ""
              } bg-white`}
            >
              <div className="flex-1 text-[13px]">
                <div className="font-semibold text-black">{item.productName}</div>
                <div className="text-black/60">
                  {item.variantLabel} × {item.quantity}
                </div>
              </div>
              <div className="font-semibold text-black text-[13px]">
                {formatINR(Math.round(item.totalPaise / 100))}
              </div>
            </div>
          ))}
        </div>
        <p className="text-[12px] text-black/50">
          <Package size={12} className="inline mr-1" />
          All items in this order will be included in your return request.
        </p>
      </div>

      {/* Return Reason */}
      <div className="space-y-2">
        <label
          htmlFor="return-reason"
          className="block text-[13px] font-medium text-black"
        >
          Return reason <span className="text-red-700">*</span>
        </label>
        <select
          id="return-reason"
          value={selectedReason}
          onChange={(e) => setSelectedReason(e.target.value)}
          className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none focus:border-[#162332]"
        >
          {RETURN_REASONS.map((reason) => (
            <option key={reason.value} value={reason.value}>
              {reason.label}
            </option>
          ))}
        </select>
      </div>

      {/* Custom Reason (if Other selected) */}
      {selectedReason === "other" && (
        <div className="space-y-2">
          <label
            htmlFor="custom-reason"
            className="block text-[13px] font-medium text-black"
          >
            Please describe <span className="text-red-700">*</span>
          </label>
          <textarea
            id="custom-reason"
            value={customReason}
            onChange={(e) => setCustomReason(e.target.value)}
            placeholder="Describe the reason for your return (minimum 5 characters)"
            rows={3}
            className="w-full rounded-xl border border-[#111C28]/20 bg-white px-3.5 py-2.5 text-[14px] text-[#111C28] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#162332]"
          />
          <div className="text-[11px] text-black/50">
            {customReason.length} / 400 characters
          </div>
        </div>
      )}

      {/* Additional Comments */}
      <div className="space-y-2">
        <label
          htmlFor="return-comments"
          className="block text-[13px] font-medium text-black"
        >
          Additional details (optional)
        </label>
        <textarea
          id="return-comments"
          value={comments}
          onChange={(e) => setComments(e.target.value)}
          placeholder="Any additional information that might help us process your return faster"
          rows={3}
          className="w-full rounded-xl border border-[#111C28]/20 bg-white px-3.5 py-2.5 text-[14px] text-[#111C28] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#162332]"
        />
        <div className="text-[11px] text-black/50">
          {comments.length} / 500 characters
        </div>
      </div>

      {/* Review Summary */}
      {step === "review" && (
        <div className="bg-[#F7F8FA] border border-black/10 rounded-2xl p-4 space-y-3">
          <div className="font-semibold text-[14px] text-black flex items-center gap-2">
            <Check size={16} />
            Review your return request
          </div>
          <div className="space-y-2.5 text-[13px]">
            <div className="flex justify-between">
              <span className="text-black/60">Order number:</span>
              <span className="font-semibold text-black">{order.orderNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-black/60">Items:</span>
              <span className="font-semibold text-black">
                {order.items.length} item{order.items.length !== 1 ? "s" : ""}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-black/60">Reason:</span>
              <span className="font-semibold text-black">
                {selectedReason === "other"
                  ? customReason.substring(0, 30)
                  : RETURN_REASONS.find((r) => r.value === selectedReason)?.label}
              </span>
            </div>
            <div className="border-t border-black/10 pt-2 flex justify-between">
              <span className="text-black/60">Expected refund:</span>
              <span className="font-bold text-black">
                {formatINR(Math.round(order.totalPaise / 100))}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-2 pt-2">
        {step === "review" ? (
          <>
            <button
              type="button"
              onClick={() => setStep("select")}
              className="px-4 py-2.5 rounded-full border border-black text-black type-label hover:bg-black hover:text-white transition-colors inline-flex items-center gap-1.5"
            >
              <ChevronLeft size={14} />
              <span>Edit</span>
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-full bg-black text-white type-label hover:bg-black/85 transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <span className="inline-block animate-spin">⟳</span>
                  <span>Submitting...</span>
                </>
              ) : (
                <>
                  <Check size={14} />
                  <span>Confirm & submit</span>
                </>
              )}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setStep("review")}
            disabled={
              (selectedReason === "other" && customReason.length < 5) ||
              isSubmitting
            }
            className="px-5 py-2.5 rounded-full bg-black text-white type-label hover:bg-black/85 transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Review & submit</span>
          </button>
        )}
      </div>

      <p className="text-[12px] text-black/50 pt-2">
        By submitting this return request, you agree to our{" "}
        <Link href="/policies/returns" className="underline hover:no-underline">
          returns policy
        </Link>
        .
      </p>
    </form>
  );
}
