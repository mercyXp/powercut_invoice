"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Printer, CheckCircle2, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PowerCutLogo } from "@/components/brand/Logo";
import { ChannelBadge, InvoiceStatusBadge, SmsStatusBadge } from "@/components/StatusBadge";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateTime, formatZMW } from "@/lib/utils";
import { useToast } from "@/components/providers";

interface InvoiceDetail {
  id: string;
  provisional_reference: string;
  business_name: string;
  business_tpin: string;
  business_address: string;
  business_phone: string;
  business_verification_status: string;
  buyer_name: string;
  buyer_tpin: string;
  buyer_phone: string | null;
  buyer_email: string | null;
  channel: string;
  status: string;
  payment_method: string | null;
  notes: string | null;
  subtotal: string;
  tax_amount: string;
  total_amount: string;
  currency: string;
  sync_attempts_count: number;
  last_sync_at: string | null;
  zra_reference: string | null;
  rejection_code: string | null;
  rejection_reason: string | null;
  created_at: string;
  confirmed_at: string | null;
  items: Array<{
    id: string;
    description: string;
    quantity: string;
    unit_price: string;
    tax_rate: string;
    tax_amount: string;
    line_total: string;
  }>;
  sync_attempts: Array<{
    id: string;
    attempt_number: number;
    provider: string;
    response_status: string;
    error_code: string | null;
    error_message: string | null;
    attempted_at: string;
  }>;
  sms_notifications: Array<{
    id: string;
    recipient_name: string;
    recipient_phone: string;
    message: string;
    status: string;
    sent_at: string | null;
    created_at: string;
  }>;
  audit_logs: Array<{
    id: string;
    action: string;
    created_at: string;
    ip_address: string | null;
    metadata_json: Record<string, unknown>;
  }>;
}

export default function InvoiceDetailPage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: inv, isLoading, isError } = useQuery({
    queryKey: ["invoice-detail", params.id],
    queryFn: () => apiFetch<InvoiceDetail>(`/invoices/${params.id}`),
  });

  const handleConfirmDraft = async () => {
    if (!inv) return;
    try {
      await apiFetch(`/invoices/${inv.id}/confirm`, { method: "POST" });
      await queryClient.invalidateQueries({ queryKey: ["invoice-detail", params.id] });
      toast({
        title: "Invoice request confirmed",
        description: "Status updated to PENDING_SYNC and simulated SMS alerts created.",
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Confirmation failed",
        description: err instanceof ApiError ? err.detail : "Error",
        variant: "error",
      });
    }
  };

  if (isLoading) {
    return <div className="p-8 text-sm text-ink-muted">Loading invoice details...</div>;
  }

  if (isError || !inv) {
    return (
      <div className="p-8 space-y-3">
        <p className="text-sm text-status-danger">Invoice record not found or inaccessible.</p>
        <Link href="/dashboard/invoices" className="text-xs text-brand-blue hover:underline">
          Back to Invoices
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/invoices">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-bold text-navy font-mono">{inv.provisional_reference}</h1>
            <div className="flex items-center gap-2 mt-1">
              <InvoiceStatusBadge status={inv.status} />
              <ChannelBadge channel={inv.channel} />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {inv.status === "DRAFT" && (
            <Button variant="orange" size="sm" onClick={handleConfirmDraft}>
              <CheckCircle2 className="h-4 w-4" />
              Confirm &amp; Queue for Sync
            </Button>
          )}
          <Button variant="navy" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print / Export PDF
          </Button>
        </div>
      </div>

      {/* Printable Provisional Invoice Document */}
      <Card className="border-2 border-slate-300">
        <CardContent className="p-6 sm:p-8 space-y-6">
          {/* Mandatory Provisional Banner */}
          <div className="rounded-lg border-2 border-brand-orange bg-orange-50 px-4 py-2.5 text-center">
            <p className="text-xs sm:text-sm font-bold tracking-wide text-orange-900">
              PROVISIONAL INVOICE REQUEST — NOT AN OFFICIAL ZRA TAX INVOICE
            </p>
            <p className="text-[11px] text-orange-800 mt-0.5">
              Generated by PowerCut Invoice business continuity prototype. Official ZRA tax invoice
              numbers require ZRA approval and live integration.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row justify-between gap-4 border-b border-surface-border pb-5">
            <PowerCutLogo variant="dark" showBadge={false} />
            <div className="sm:text-right text-xs space-y-1">
              <div className="text-ink-muted uppercase font-semibold">Provisional Reference</div>
              <div className="text-lg font-bold font-mono text-navy">{inv.provisional_reference}</div>
              <div>Submitted: {formatDateTime(inv.created_at)}</div>
              <div>Channel: {inv.channel} | Payment: {inv.payment_method || "—"}</div>
              {inv.zra_reference && (
                <div className="text-status-success font-semibold">
                  Simulator Ack: {inv.zra_reference}
                </div>
              )}
            </div>
          </div>

          {inv.status === "REJECTED" && inv.rejection_reason && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-900 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-status-danger shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">
                  Rejected by ZRA Simulator ({inv.rejection_code || "ERR"})
                </div>
                <p className="mt-0.5">{inv.rejection_reason}</p>
              </div>
            </div>
          )}

          {/* Seller & Buyer Info */}
          <div className="grid sm:grid-cols-2 gap-6 text-xs">
            <div className="rounded-lg border border-surface-border bg-surface-bg p-4 space-y-1">
              <div className="font-bold uppercase tracking-wider text-ink-muted mb-1">
                Seller (Demo Business)
              </div>
              <div className="text-sm font-bold text-navy">{inv.business_name}</div>
              <div>Sample TPIN: {inv.business_tpin} ({inv.business_verification_status})</div>
              <div>{inv.business_address}</div>
              <div>Phone: {inv.business_phone}</div>
            </div>
            <div className="rounded-lg border border-surface-border bg-surface-bg p-4 space-y-1">
              <div className="font-bold uppercase tracking-wider text-ink-muted mb-1">
                Buyer Information
              </div>
              <div className="text-sm font-bold text-navy">{inv.buyer_name}</div>
              <div>Sample TPIN: {inv.buyer_tpin} (Unverified Prototype)</div>
              {inv.buyer_phone && <div>Phone: {inv.buyer_phone}</div>}
              {inv.buyer_email && <div>Email: {inv.buyer_email}</div>}
            </div>
          </div>

          {/* Items Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-surface-border bg-surface-bg text-left text-xs font-semibold text-ink-muted">
                  <th className="py-2.5 px-3">Item Description</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 px-3 text-right">Sample Tax Rate</th>
                  <th className="py-2.5 px-3 text-right">Tax</th>
                  <th className="py-2.5 px-3 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {inv.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 px-3 font-medium text-ink">{item.description}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{item.quantity}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      {formatZMW(item.unit_price)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      {(Number(item.tax_rate) * 100).toFixed(0)}%
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      {formatZMW(item.tax_amount)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-navy">
                      {formatZMW(item.line_total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-full max-w-xs space-y-2 text-sm border-t border-surface-border pt-3">
              <div className="flex justify-between text-ink-muted">
                <span>Subtotal</span>
                <span className="tabular-nums font-medium text-ink">
                  {formatZMW(inv.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-ink-muted">
                <span>Tax (Sample Rate)</span>
                <span className="tabular-nums font-medium text-ink">
                  {formatZMW(inv.tax_amount)}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-navy border-t border-surface-border pt-2">
                <span>Total ({inv.currency})</span>
                <span className="tabular-nums">{formatZMW(inv.total_amount)}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sync History, SMS Records, Audit History */}
      <div className="grid lg:grid-cols-3 gap-6 no-print">
        <Card>
          <CardHeader>
            <CardTitle>Synchronisation History</CardTitle>
            <CardDescription>{inv.sync_attempts.length} recorded attempt(s)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {inv.sync_attempts.length === 0 ? (
              <p className="text-ink-muted">Awaiting first synchronisation worker run.</p>
            ) : (
              inv.sync_attempts.map((a) => (
                <div key={a.id} className="rounded-lg border border-surface-border p-3 bg-surface-bg">
                  <div className="flex justify-between font-semibold text-navy">
                    <span>Attempt #{a.attempt_number}</span>
                    <span>{a.response_status}</span>
                  </div>
                  <div className="text-[11px] text-ink-muted mt-1">
                    {formatDateTime(a.attempted_at)}
                  </div>
                  {a.error_message && (
                    <p className="text-status-danger mt-1">{a.error_message}</p>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>SMS Delivery Records</CardTitle>
            <CardDescription>Simulated seller &amp; buyer SMS notifications</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {inv.sms_notifications.length === 0 ? (
              <p className="text-ink-muted">No SMS records attached.</p>
            ) : (
              inv.sms_notifications.map((s) => (
                <div key={s.id} className="rounded-lg border border-surface-border p-3 bg-surface-bg">
                  <div className="flex justify-between items-center font-semibold text-navy">
                    <span>{s.recipient_name}</span>
                    <SmsStatusBadge status={s.status} />
                  </div>
                  <div className="text-[11px] text-ink-muted">{s.recipient_phone}</div>
                  <p className="mt-1.5 font-mono text-[11px] text-ink whitespace-pre-wrap">
                    {s.message}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Audit History</CardTitle>
            <CardDescription>Immutable event log for this transaction</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {inv.audit_logs.map((log) => (
              <div key={log.id} className="rounded-lg border border-surface-border p-3 bg-surface-bg">
                <div className="font-semibold text-navy">{log.action}</div>
                <div className="text-[11px] text-ink-muted mt-0.5">
                  {formatDateTime(log.created_at)}
                  {log.ip_address ? ` • IP ${log.ip_address}` : ""}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
