"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastTone = "success" | "info" | "warning" | "error";

export interface ToastInput {
  title: string;
  description?: string;
  tone?: ToastTone;
  durationMs?: number;
}

interface ToastEntry extends ToastInput {
  id: string;
  tone: ToastTone;
}

interface ToastContextValue {
  pushToast: (input: ToastInput) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useAdminToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useAdminToast must be used within ToastProvider");
  }
  return ctx;
}

const TONE_BORDER: Record<ToastTone, string> = {
  success: "border-[var(--admin-green-border)]",
  info: "border-[var(--admin-blue-border)]",
  warning: "border-[var(--admin-amber-border)]",
  error: "border-[var(--admin-red-border)]",
};

function renderToastIcon(tone: ToastTone) {
  const cls = "w-4 h-4 shrink-0";
  switch (tone) {
    case "success":
      return <CheckCircle2 className={cn(cls, "text-[var(--admin-green)]")} strokeWidth={1.75} />;
    case "warning":
      return <AlertTriangle className={cn(cls, "text-[var(--admin-amber)]")} strokeWidth={1.75} />;
    case "error":
      return <XCircle className={cn(cls, "text-[var(--admin-red)]")} strokeWidth={1.75} />;
    case "info":
      return <Info className={cn(cls, "text-[var(--admin-blue)]")} strokeWidth={1.75} />;
  }
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    ({ title, description, tone = "info", durationMs = 4000 }: ToastInput) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, durationMs);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ pushToast, dismissToast }}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)] pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={cn(
              "pointer-events-auto rounded-xl border bg-[var(--admin-card)] text-[var(--admin-text)] p-3.5 shadow-lg flex items-start gap-2.5",
              TONE_BORDER[t.tone]
            )}
          >
            <div className="mt-0.5">{renderToastIcon(t.tone)}</div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold">{t.title}</div>
              {t.description && (
                <div className="text-[11px] text-[var(--admin-secondary)] mt-0.5">
                  {t.description}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="p-0.5 rounded text-[var(--admin-muted)] hover:text-[var(--admin-text)]"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
