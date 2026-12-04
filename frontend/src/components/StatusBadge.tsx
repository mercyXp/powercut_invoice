import React from "react";
import { cn, INVOICE_STATUS_META, SMS_STATUS_META } from "@/lib/utils";

export function InvoiceStatusBadge({ status }: { status: string }) {
  const meta = INVOICE_STATUS_META[status] || {
    label: status,
    className: "bg-slate-100 text-slate-700 border-slate-200",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        meta.className
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          status === "SYNCED_SIMULATED" && "bg-status-success",
          status === "PENDING_SYNC" && "bg-status-warning",
          status === "REJECTED" && "bg-status-danger",
          status === "SYNCING" && "bg-brand-blue animate-pulse",
          (status === "DRAFT" || status === "CANCELLED") && "bg-slate-400"
        )}
      />
      {meta.label}
    </span>
  );
}

export function SmsStatusBadge({ status }: { status: string }) {
  const meta = SMS_STATUS_META[status] || {
    label: status,
    className: "bg-slate-100 text-slate-700 border-slate-200",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        meta.className
      )}
    >
      {meta.label}
    </span>
  );
}

export function ChannelBadge({ channel }: { channel: string }) {
  const isUssd = channel === "USSD";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide",
        isUssd
          ? "bg-orange-50 text-orange-700 border-orange-200"
          : "bg-slate-100 text-slate-700 border-slate-200"
      )}
    >
      {channel}
    </span>
  );
}
