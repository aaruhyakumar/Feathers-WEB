"use client";

import React, { useState } from "react";
import { LifeBuoy, Mail, Phone, Send } from "lucide-react";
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
}

const TOPICS = [
  { value: "order_help", label: "Order Assistance & Delivery" },
  { value: "return_exchange", label: "Return or Size Exchange" },
  { value: "warranty", label: "Manufacturer Warranty Enquiry" },
  { value: "damaged_incorrect", label: "Damaged or Incorrect Item" },
  { value: "product_enquiry", label: "General Equipment Enquiry" },
] as const;

export function SupportCentreTab({
  tickets,
  orders,
  onRefresh,
}: SupportCentreTabProps) {
  const [topic, setTopic] = useState<string>("order_help");
  const [orderNumber, setOrderNumber] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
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
        "Support ticket recorded. Our Indiranagar team responds via email/phone using your registered contact details."
      );
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Official Contact Channels & Policies */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="border border-black rounded-[24px] p-6 space-y-3 bg-white">
          <span className="type-label text-black/55 block">
            PRO SHOP SUPPORT CHANNELS
          </span>
          <h2 className="font-semibold text-lg">Feathers Badminton Pvt. Ltd.</h2>
          <p className="text-xs sm:text-sm text-black/70 leading-relaxed">
            100ft Road, Indiranagar, Bengaluru, Karnataka 560038
            <br />
            Open Daily: 10:00 AM – 8:30 PM IST
          </p>
          <div className="flex flex-wrap gap-4 pt-1 text-xs font-mono">
            <span className="inline-flex items-center gap-1.5">
              <Mail size={13} />
              <span>support@feathersbadminton.in</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Phone size={13} />
              <span>+91 98000 10001</span>
            </span>
          </div>
        </div>

        <div className="border border-black/25 rounded-[24px] p-6 space-y-3 bg-black/[0.02]">
          <span className="type-label text-black/55 block">
            VERIFIED POLICIES
          </span>
          <h2 className="font-semibold text-lg">Returns, Shipping &amp; Warranty</h2>
          <p className="text-xs sm:text-sm text-black/70 leading-relaxed">
            Eligible unused items carry a 7-day return &amp; exchange window with
            GST credit-note refunds in 3–5 business days.
          </p>
          <div className="flex flex-wrap gap-4 pt-1">
            <TransitionLink
              href="/policies/returns"
              className="type-label link-underline"
            >
              Returns Policy →
            </TransitionLink>
            <TransitionLink
              href="/policies/shipping"
              className="type-label link-underline"
            >
              Shipping Policy →
            </TransitionLink>
          </div>
        </div>
      </div>

      {/* Submit Support Request */}
      <form
        onSubmit={handleSubmit}
        className="border border-black rounded-[28px] p-6 sm:p-8 space-y-4 bg-white"
      >
        <div className="flex items-center gap-2">
          <LifeBuoy size={16} />
          <h3 className="font-semibold text-lg">Raise a Support Request</h3>
        </div>

        {error && (
          <p className="text-xs font-mono text-red-700">{error}</p>
        )}
        {feedback && (
          <p className="text-xs font-mono text-emerald-700">{feedback}</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="border border-black/30 rounded-full px-4 py-2.5 bg-white"
          >
            {TOPICS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>

          {orders.length > 0 ? (
            <select
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              className="border border-black/30 rounded-full px-4 py-2.5 bg-white font-mono text-xs"
            >
              <option value="">Link an Order (Optional)</option>
              {orders.map((o) => (
                <option key={o.id} value={o.orderNumber}>
                  {o.orderNumber} ({o.status})
                </option>
              ))}
            </select>
          ) : (
            <input
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="Order Number (Optional)"
              className="border border-black/30 rounded-full px-4 py-2.5 font-mono text-xs"
            />
          )}
        </div>

        <input
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Subject *"
          className="w-full border border-black/30 rounded-full px-4 py-2.5 text-sm"
        />

        <textarea
          required
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Describe your order issue, return/exchange need, damaged item details, or equipment question *"
          className="w-full border border-black/30 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-black"
        />

        <button
          type="submit"
          disabled={busy}
          className="btn-solid-black px-7 py-3 type-label inline-flex items-center gap-2"
        >
          <Send size={13} />
          <span>{busy ? "Submitting..." : "Submit Request"}</span>
        </button>
      </form>

      {/* Submitted Requests */}
      <div className="space-y-3">
        <span className="type-label text-black/55 block">
          YOUR SUPPORT REQUESTS ({tickets.length})
        </span>
        {tickets.length === 0 ? (
          <div className="border border-black/20 rounded-2xl p-6 text-xs font-mono text-black/55">
            No support requests raised yet.
          </div>
        ) : (
          <div className="divide-y divide-black/15 border border-black rounded-[24px] overflow-hidden bg-white">
            {tickets.map((t) => (
              <div key={t.id} className="p-5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-sm">{t.subject}</span>
                  <span className="px-3 py-0.5 rounded-full bg-black text-white text-[10px] font-mono uppercase">
                    {t.status}
                  </span>
                </div>
                <p className="text-xs font-mono text-black/55">
                  Topic: {t.topic.replaceAll("_", " ")}
                  {t.orderNumber ? ` · Order ${t.orderNumber}` : ""} ·{" "}
                  {new Date(t.createdAt).toLocaleDateString("en-IN")}
                </p>
                <p className="text-xs text-black/75 pt-1">{t.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
