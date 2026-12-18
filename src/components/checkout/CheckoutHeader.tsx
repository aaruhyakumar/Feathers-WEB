"use client";

import React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronRight,
  Clock,
  Lock,
} from "lucide-react";

export type CheckoutStep = "delivery" | "payment" | "confirmation";
export type StepProgressStatus =
  | "completed"
  | "active"
  | "pending"
  | "awaiting_payment"
  | "failed";

export interface CheckoutProgressState {
  delivery: StepProgressStatus;
  payment: StepProgressStatus;
  confirmation: StepProgressStatus;
}

interface CheckoutHeaderProps {
  currentStep: CheckoutStep;
  progress?: CheckoutProgressState;
}

const STEPS: ReadonlyArray<{ id: CheckoutStep; label: string }> = [
  { id: "delivery", label: "Delivery" },
  { id: "payment", label: "Payment" },
  { id: "confirmation", label: "Confirmation" },
];

function getDefaultProgress(currentStep: CheckoutStep): CheckoutProgressState {
  if (currentStep === "confirmation") {
    return {
      delivery: "completed",
      payment: "awaiting_payment",
      confirmation: "active",
    };
  }
  if (currentStep === "payment") {
    return {
      delivery: "completed",
      payment: "active",
      confirmation: "pending",
    };
  }
  return {
    delivery: "active",
    payment: "pending",
    confirmation: "pending",
  };
}

export function CheckoutHeader({
  currentStep,
  progress,
}: CheckoutHeaderProps) {
  const stepStates = progress ?? getDefaultProgress(currentStep);

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-[#111C28]/10">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/"
            className="text-[20px] sm:text-[22px] font-bold tracking-[-0.04em] text-[#111C28] hover:opacity-85 transition-opacity shrink-0"
            style={{
              fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
            }}
          >
            FEATHERS
          </Link>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[12px] font-medium text-[#475569] pl-3 border-l border-[#111C28]/12 whitespace-nowrap">
            <Lock size={13} className="text-[#162332]" aria-hidden="true" />
            <span>Secure checkout</span>
          </span>
        </div>

        {/* Desktop Progression */}
        <nav
          aria-label="Checkout progress"
          className="hidden md:flex items-center gap-2 text-[12.5px]"
        >
          {STEPS.map((step, idx) => {
            const status = stepStates[step.id];
            const isActive = status === "active";
            const isCompleted = status === "completed";
            const isAwaitingPayment = status === "awaiting_payment";
            const isFailed = status === "failed";

            const pillClass = isActive
              ? "bg-[#162332] text-white font-semibold"
              : isCompleted
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium"
              : isAwaitingPayment
              ? "bg-amber-50 text-amber-800 border border-amber-200 font-medium"
              : isFailed
              ? "bg-red-50 text-red-700 border border-red-200 font-medium"
              : "text-[#64748B] font-medium";

            const badgeClass = isActive
              ? "bg-white text-[#162332]"
              : isCompleted
              ? "bg-emerald-600 text-white"
              : isAwaitingPayment
              ? "bg-amber-600 text-white"
              : isFailed
              ? "bg-red-600 text-white"
              : "bg-[#F7F8FA] text-[#64748B] border border-[#111C28]/15";

            return (
              <React.Fragment key={step.id}>
                <div
                  aria-current={isActive ? "step" : undefined}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${pillClass}`}
                >
                  <span
                    className={`w-4 h-4 rounded-full text-[10.5px] font-semibold inline-flex items-center justify-center ${badgeClass}`}
                  >
                    {isCompleted ? (
                      <Check size={10} strokeWidth={3} aria-hidden="true" />
                    ) : isAwaitingPayment ? (
                      <Clock size={10} strokeWidth={2.5} aria-hidden="true" />
                    ) : isFailed ? (
                      <AlertCircle
                        size={10}
                        strokeWidth={2.5}
                        aria-hidden="true"
                      />
                    ) : (
                      idx + 1
                    )}
                  </span>
                  <span>
                    {step.label}
                    {isAwaitingPayment ? " (pending)" : ""}
                  </span>
                </div>
                {idx < STEPS.length - 1 && (
                  <ChevronRight
                    size={13}
                    className="text-[#94A3B8]"
                    aria-hidden="true"
                  />
                )}
              </React.Fragment>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/cart"
            className="min-h-[44px] inline-flex items-center gap-1.5 text-[12.5px] sm:text-[13px] font-semibold text-[#162332] hover:text-[#111C28] hover:underline underline-offset-4 whitespace-nowrap"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span className="hidden sm:inline">Return to shopping bag</span>
            <span className="sm:hidden">Bag</span>
          </Link>
        </div>
      </div>

      {/* Mobile & Tablet Compact Progression Strip aligned to main container */}
      <div className="md:hidden border-t border-[#111C28]/8 bg-[#F7F8FA]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-2 text-[11.5px]">
          <nav
            aria-label="Mobile checkout progress"
            className="flex items-center gap-1.5 overflow-x-auto"
          >
            {STEPS.map((step, idx) => {
              const status = stepStates[step.id];
              const isActive = status === "active";
              const isCompleted = status === "completed";
              const isAwaitingPayment = status === "awaiting_payment";
              const isFailed = status === "failed";

              const textClass = isActive
                ? "text-[#111C28] font-semibold"
                : isCompleted
                ? "text-emerald-700 font-medium"
                : isAwaitingPayment
                ? "text-amber-800 font-medium"
                : isFailed
                ? "text-red-700 font-medium"
                : "text-[#64748B] font-medium";

              return (
                <React.Fragment key={step.id}>
                  <span
                    aria-current={isActive ? "step" : undefined}
                    className={`inline-flex items-center gap-1 whitespace-nowrap ${textClass}`}
                  >
                    <span>
                      {idx + 1}. {step.label}
                      {isAwaitingPayment ? " (pending)" : ""}
                    </span>
                  </span>
                  {idx < STEPS.length - 1 && (
                    <ChevronRight
                      size={11}
                      className="text-[#94A3B8] shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </React.Fragment>
              );
            })}
          </nav>

          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#475569] shrink-0">
            <Lock size={11} className="text-[#162332]" aria-hidden="true" />
            <span>Secure</span>
          </span>
        </div>
      </div>
    </header>
  );
}
