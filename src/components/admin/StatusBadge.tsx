import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Package,
  RotateCcw,
  Truck,
  XCircle,
} from "lucide-react";
import { ADMIN_STATUS_CONFIG, type StatusIconKey, type StatusSemanticTone } from "@/config/admin";

const TONE_STYLES: Record<StatusSemanticTone, string> = {
  green:
    "bg-[var(--admin-green-bg)] text-[var(--admin-green)] border-[var(--admin-green-border)]",
  amber:
    "bg-[var(--admin-amber-bg)] text-[var(--admin-amber)] border-[var(--admin-amber-border)]",
  red: "bg-[var(--admin-red-bg)] text-[var(--admin-red)] border-[var(--admin-red-border)]",
  blue:
    "bg-[var(--admin-blue-bg)] text-[var(--admin-blue)] border-[var(--admin-blue-border)]",
  lavender:
    "bg-[var(--admin-lavender-bg)] text-[var(--admin-lavender-fg)] border-[var(--admin-lavender-border)]",
  grey:
    "bg-[var(--admin-grey-bg)] text-[var(--admin-grey)] border-[var(--admin-grey-border)]",
};

function renderIcon(key: StatusIconKey) {
  const cls = "w-3.5 h-3.5 shrink-0";
  const sw = 1.75;
  switch (key) {
    case "check":
      return <CheckCircle2 className={cls} strokeWidth={sw} aria-hidden="true" />;
    case "clock":
      return <Clock className={cls} strokeWidth={sw} aria-hidden="true" />;
    case "alert":
      return <AlertTriangle className={cls} strokeWidth={sw} aria-hidden="true" />;
    case "x":
      return <XCircle className={cls} strokeWidth={sw} aria-hidden="true" />;
    case "package":
      return <Package className={cls} strokeWidth={sw} aria-hidden="true" />;
    case "truck":
      return <Truck className={cls} strokeWidth={sw} aria-hidden="true" />;
    case "file":
      return <FileText className={cls} strokeWidth={sw} aria-hidden="true" />;
    case "rotate":
      return <RotateCcw className={cls} strokeWidth={sw} aria-hidden="true" />;
  }
}

export function StatusBadge({
  status,
  customLabel,
  labelOverride,
}: {
  status: string;
  customLabel?: string;
  labelOverride?: string;
}) {
  const cfg = ADMIN_STATUS_CONFIG[status.toLowerCase()] ?? {
    label: status.replace(/_/g, " "),
    tone: "grey" as const,
    icon: "file" as const,
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[12px] font-medium border whitespace-nowrap ${TONE_STYLES[cfg.tone]}`}
    >
      {renderIcon(cfg.icon)}
      <span>{customLabel ?? labelOverride ?? cfg.label}</span>
    </span>
  );
}
