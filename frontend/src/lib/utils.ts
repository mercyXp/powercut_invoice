import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatZMW(value: number | string | null | undefined): string {
  const num = typeof value === "string" ? parseFloat(value) : Number(value ?? 0);
  if (Number.isNaN(num)) return "ZMW 0.00";
  return `ZMW ${num.toLocaleString("en-ZM", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-ZM", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-ZM", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

export const INVOICE_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  DRAFT: {
    label: "Draft",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
  PENDING_SYNC: {
    label: "Pending Sync",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  SYNCING: {
    label: "Syncing",
    className: "bg-blue-50 text-blue-700 border-blue-200",
  },
  SYNCED_SIMULATED: {
    label: "Synced (Simulated)",
    className: "bg-green-50 text-green-700 border-green-200",
  },
  REJECTED: {
    label: "Rejected",
    className: "bg-red-50 text-red-700 border-red-200",
  },
  CANCELLED: {
    label: "Cancelled",
    className: "bg-slate-100 text-slate-500 border-slate-200",
  },
};

export const SMS_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  QUEUED: {
    label: "Queued",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  SENT_SIMULATED: {
    label: "Sent (Simulated)",
    className: "bg-green-50 text-green-700 border-green-200",
  },
  FAILED: {
    label: "Failed",
    className: "bg-red-50 text-red-700 border-red-200",
  },
};
