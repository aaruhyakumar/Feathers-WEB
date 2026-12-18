"use client";

import React, { useState } from "react";
import { AlertCircle, Check, LifeBuoy, Mail, Phone, Send } from "lucide-react";
import { TransitionLink } from "@/components/TransitionLink";
import type { CustomerOrderDetail } from "@/components/account/OrderTrackingView";

export interface CustomerSupportTicketItem {
  id: string;
  orderNumber: string | null;
  topic: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
}

interface SupportCentreTabProps {
  tickets: CustomerSupportTicketItem[];
  orders: CustomerOrderDetail[];
  onRefresh: () => Promise<void>;
  initialOrderNumber?: string;
}

const TOPICS = [
  { value: "order_help", label: "Order assistance & delivery" },
  { value: "return_exchange", label: "Return or size exchange" },
  { value: "warranty", label: "Manufacturer warranty enquiry" },
  { value: "damaged_incorrect", label: "Damaged or incorrect item" },
  { value: "product_enquiry", label: "General equipment enquiry" },
] as const;

export function SupportCentreTab({
  tickets,
  orders,
  onRefresh,
  initialOrderNumber,
}: SupportCentreTabProps) {
  const [topic, setTopic] = useState<string>("order_help");
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber ?? "");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const errs: Record<string, string> = {};
    if (subject.trim().length < 3) {
      errs.subject = "Enter a brief subject (at least 3 characters).";
    }
    if (message.trim().length < 10) {
      errs.message = "Describe your request in at least 10 characters.";
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setBusy(true);
    try {
      const res = await fetch("/api/customer/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          orderNumber: orderNumber.trim() || null,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not submit support request.");
        return;
      }
      setSubject("");
      setMessage("");
      setFeedback(
        "Support request recorded. Our Indiranagar team responds via email or phone using your registered contact details."
      );
      await onRefresh();
    } catch {
      setError("Network error while submitting support request.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2
          className="text-[20px] font-bold text-[#111C28]"
          style={{
            fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
          }}
        >
          Help & support
        </h2>
        <p className="text-[13.5px] text-[#475569] mt-0.5">
          Reach our Bengaluru store team or raise a support enquiry.
        </p>
      </div>

      {/* Contact Channels & Policies */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[#111C28]/12 bg-white p-5 sm:p-6 space-y-2.5">
          <h3 className="text-[15.5px] font-bold text-[#111C28]">
            Feathers Badminton Pvt. Ltd.
          </h3>
          <p className="text-[13px] text-[#475569] leading-relaxed">
            100ft Road, Indiranagar, Bengaluru, Karnataka 560038
            <br />
            Open daily: 10:00 AM – 8:30 PM IST
          </p>
          <div className="flex flex-wrap gap-4 pt-1 text-[12.5px] text-[#111C28]">
            <a
              href="mailto:support@feathersbadminton.in"
              className="inline-flex items-center gap-1.5 hover:underline underline-offset-2"
            >
              <Mail size={13} className="text-[#162332]" />
              <span>support@feathersbadminton.in</span>
            </a>
            <a
              href="tel:+919800010001"
              className="inline-flex items-center gap-1.5 tabular-nums hover:underline underline-offset-2"
            >
              <Phone size={13} className="text-[#162332]" />
              <span>+91 98000 10001</span>
            </a>
          </div>
        </div>

        <div className="rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-5 sm:p-6 space-y-2.5">
          <h3 className="text-[15.5px] font-bold text-[#111C28]">
            Returns, shipping & policies
          </h3>
          <p className="text-[13px] text-[#475569] leading-relaxed">
            Review our return eligibility window, shipping coverage and store
            terms.
          </p>
          <div className="flex flex-wrap gap-4 pt-1 text-[13px] font-semibold text-[#162332]">
            <TransitionLink
              href="/policies/returns"
              className="hover:underline underline-offset-4"
            >
              Returns policy →
            </TransitionLink>
            <TransitionLink
              href="/policies/shipping"
              className="hover:underline underline-offset-4"
            >
              Shipping policy →
            </TransitionLink>
            <TransitionLink
              href="/policies/contact"
              className="hover:underline underline-offset-4"
            >
              Contact page →
            </TransitionLink>
          </div>
        </div>
      </div>

      {/* Submit Support Request */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-2xl border border-[#111C28]/12 bg-white p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <LifeBuoy size={17} className="text-[#162332]" />
          <h3 className="text-[16px] font-bold text-[#111C28]">
            Raise a support request
          </h3>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-2 text-[13px] font-medium text-red-800"
          >
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {feedback && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-start gap-2 text-[13px] font-medium text-emerald-800"
          >
            <Check size={15} className="shrink-0 mt-0.5" />
            <span>{feedback}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="support-topic"
              className="block text-[13px] font-medium text-[#111C28]"
            >
              Topic
            </label>
            <select
              id="support-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none focus:border-[#162332]"
            >
              {TOPICS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="support-order"
              className="block text-[13px] font-medium text-[#111C28]"
            >
              Related order (optional)
            </label>
            {orders.length > 0 ? (
              <select
                id="support-order"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none focus:border-[#162332]"
              >
                <option value="">None selected</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.orderNumber}>
                    {o.orderNumber} ({o.status.replaceAll("_", " ")})
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="support-order"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="Order reference (optional)"
                className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#162332]"
              />
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="support-subject"
            className="block text-[13px] font-medium text-[#111C28]"
          >
            Subject <span className="text-red-700">*</span>
          </label>
          <input
            id="support-subject"
            required
            aria-invalid={Boolean(fieldErrors.subject)}
            aria-describedby={
              fieldErrors.subject ? "support-err-subject" : undefined
            }
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              if (fieldErrors.subject) {
                setFieldErrors((p) => ({ ...p, subject: "" }));
              }
            }}
            placeholder="Brief summary of your enquiry"
            className={`w-full h-11 rounded-xl border bg-white px-3.5 text-[14px] text-[#111C28] placeholder:text-[#94A3B8] focus:outline-none ${
              fieldErrors.subject
                ? "border-red-500 focus:border-red-600"
                : "border-[#111C28]/20 focus:border-[#162332]"
            }`}
          />
          {fieldErrors.subject && (
            <p id="support-err-subject" className="text-[12px] text-red-700">
              {fieldErrors.subject}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="support-message"
            className="block text-[13px] font-medium text-[#111C28]"
          >
            Details <span className="text-red-700">*</span>
          </label>
          <textarea
            id="support-message"
            required
            rows={4}
            aria-invalid={Boolean(fieldErrors.message)}
            aria-describedby={
              fieldErrors.message ? "support-err-message" : undefined
            }
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (fieldErrors.message) {
                setFieldErrors((p) => ({ ...p, message: "" }));
              }
            }}
            placeholder="Describe your order question, return/exchange need, or equipment enquiry"
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-[14px] text-[#111C28] placeholder:text-[#94A3B8] focus:outline-none ${
              fieldErrors.message
                ? "border-red-500 focus:border-red-600"
                : "border-[#111C28]/20 focus:border-[#162332]"
            }`}
          />
          {fieldErrors.message && (
            <p id="support-err-message" className="text-[12px] text-red-700">
              {fieldErrors.message}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={busy}
          className="min-h-[42px] h-11 px-5 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[13.5px] font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer transition-colors"
        >
          <Send size={14} />
          <span>{busy ? "Submitting..." : "Submit request"}</span>
        </button>
      </form>

      {/* Submitted Requests */}
      <div className="space-y-3">
        <h3 className="text-[15px] font-bold text-[#111C28]">
          Your support requests ({tickets.length})
        </h3>
        {tickets.length === 0 ? (
          <div className="rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-6 text-[13px] text-[#475569]">
            No support requests submitted yet.
          </div>
        ) : (
          <div className="divide-y divide-[#111C28]/10 border border-[#111C28]/12 rounded-2xl overflow-hidden bg-white">
            {tickets.map((t) => (
              <div key={t.id} className="p-5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[14px] text-[#111C28]">
                    {t.subject}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F7F8FA] border border-[#111C28]/15 text-[#111C28] text-[11px] font-semibold">
                    {t.status.replaceAll("_", " ")}
                  </span>
                </div>
                <p className="text-[12px] text-[#475569]">
                  {t.topic.replaceAll("_", " ")}
                  {t.orderNumber ? ` · Order ${t.orderNumber}` : ""} ·{" "}
                  {new Date(t.createdAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
                <p className="text-[13px] text-[#475569] pt-1">{t.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
