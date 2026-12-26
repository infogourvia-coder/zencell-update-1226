import { cn } from "@/lib/utils";

export type StatusTone = "neutral" | "info" | "success" | "warning" | "danger" | "purple";

const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: "border-slate-300 bg-slate-100 text-slate-800",
  info: "border-blue-300 bg-blue-100 text-blue-800",
  success: "border-emerald-300 bg-emerald-100 text-emerald-800",
  warning: "border-amber-300 bg-amber-100 text-amber-900",
  danger: "border-red-300 bg-red-100 text-red-800",
  purple: "border-violet-300 bg-violet-100 text-violet-800",
};

const KNOWN_STATUS_TONES: Record<string, StatusTone> = {
  DRAFT: "neutral",
  NEW: "neutral",
  PENDING: "warning",
  PENDING_REVIEW: "warning",
  QC_PENDING: "warning",
  IN_REVIEW: "info",
  UNDER_REVIEW: "info",
  IN_PROGRESS: "info",
  SUBMITTED: "info",
  CONFIRMED: "info",
  ACCEPTED: "info",
  SENT: "info",
  APPROVED: "success",
  RELEASED: "success",
  PASS: "success",
  READY_FOR_DISPATCH: "success",
  DELIVERED: "success",
  COMPLETED: "success",
  DONE: "success",
  PUBLISHED: "success",
  ACTIVE: "success",
  WON: "success",
  PARTIALLY_DISPATCHED: "purple",
  HOLD: "warning",
  ON_HOLD: "warning",
  QC_HOLD: "danger",
  BLOCKED: "danger",
  FAIL: "danger",
  REJECTED: "danger",
  CANCELLED: "danger",
  LOST: "danger",
  EXPIRED: "danger",
  INACTIVE: "neutral",
  RETIRED: "neutral",
  ARCHIVED: "neutral",
};

export function resolveStatusTone(status?: string | null): StatusTone {
  const key = (status ?? "").trim().toUpperCase().replace(/\s+/g, "_");
  return KNOWN_STATUS_TONES[key] ?? "neutral";
}

export function StatusBadge({
  label,
  status,
  tone,
  className,
}: {
  label?: string;
  status?: string | null;
  tone?: StatusTone;
  className?: string;
}) {
  const resolvedTone = tone ?? resolveStatusTone(status ?? label);
  const text = label ?? (status ? status.replace(/_/g, " ") : "—");
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-tight",
        TONE_CLASSES[resolvedTone],
        className
      )}
    >
      {text}
    </span>
  );
}
