"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, RotateCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { InvoiceStatusBadge } from "@/components/StatusBadge";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateTime, formatZMW } from "@/lib/utils";
import { useToast } from "@/components/providers";

interface SyncDetail {
  id: string;
  provisional_reference: string;
  business_name: string;
  buyer_name: string;
  buyer_tpin: string;
  total_amount: string;
  status: string;
  zra_reference: string | null;
  rejection_code: string | null;
  rejection_reason: string | null;
  sync_attempts: Array<{
    id: string;
    attempt_number: number;
    provider: string;
    request_payload: Record<string, unknown>;
    response_payload: Record<string, unknown> | null;
    response_status: string;
    error_code: string | null;
    error_message: string | null;
    attempted_at: string;
  }>;
}

export default function AdminSyncDetailPage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: inv, isLoading } = useQuery({
    queryKey: ["admin-sync-detail", params.id],
    queryFn: () => apiFetch<SyncDetail>(`/invoices/${params.id}`),
  });

  const handleRetry = async () => {
    if (!inv) return;
    try {
      await apiFetch(`/admin/sync/invoices/${inv.id}/retry`, { method: "POST" });
      await queryClient.invalidateQueries({ queryKey: ["admin-sync-detail", params.id] });
      toast({ title: "Synchronisation attempt completed", variant: "success" });
    } catch (err) {
      toast({
        title: "Retry failed",
        description: err instanceof ApiError ? err.detail : "Error",
        variant: "error",
      });
    }
  };

  if (isLoading || !inv) {
    return <div className="p-8 text-sm text-ink-muted">Loading synchronisation details...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/sync-queue">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" />
              Back to Queue
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-bold font-mono text-navy">{inv.provisional_reference}</h1>
            <div className="flex items-center gap-2 mt-1">
              <InvoiceStatusBadge status={inv.status} />
              <span className="text-xs text-ink-muted">
                {inv.business_name} → {inv.buyer_name} ({formatZMW(inv.total_amount)})
              </span>
            </div>
          </div>
        </div>
        {inv.status !== "SYNCED_SIMULATED" && (
          <Button variant="orange" size="sm" onClick={handleRetry}>
            <RotateCw className="h-4 w-4" />
            Trigger Sync Attempt Now
          </Button>
        )}
      </div>

      {inv.rejection_reason && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-900">
          <strong>Rejection ({inv.rejection_code}):</strong> {inv.rejection_reason}
        </div>
      )}

      <div className="space-y-4">
        {inv.sync_attempts.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-xs text-ink-muted">
              No synchronisation attempts recorded yet.
            </CardContent>
          </Card>
        ) : (
          inv.sync_attempts.map((a) => (
            <Card key={a.id}>
              <CardHeader>
                <div className="flex justify-between items-center">
                  <CardTitle className="text-sm">
                    Attempt #{a.attempt_number} — {a.response_status}
                  </CardTitle>
                  <CardDescription>{formatDateTime(a.attempted_at)}</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="grid md:grid-cols-2 gap-4 text-xs">
                <div>
                  <div className="font-semibold text-ink-muted mb-1">Request Payload</div>
                  <pre className="rounded-lg bg-slate-950 text-slate-100 p-3 overflow-x-auto font-mono text-[11px]">
                    {JSON.stringify(a.request_payload, null, 2)}
                  </pre>
                </div>
                <div>
                  <div className="font-semibold text-ink-muted mb-1">Simulator Response Payload</div>
                  <pre className="rounded-lg bg-slate-950 text-emerald-300 p-3 overflow-x-auto font-mono text-[11px]">
                    {JSON.stringify(a.response_payload, null, 2)}
                  </pre>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
