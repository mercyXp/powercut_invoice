"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Play, Power, RotateCw, Search } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InvoiceStatusBadge } from "@/components/StatusBadge";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateTime, formatZMW } from "@/lib/utils";
import { useToast } from "@/components/providers";

interface SyncStatus {
  zra_simulator_available: boolean;
  simulation_mode: string;
  pending_count: number;
  synced_count: number;
  rejected_count: number;
  failed_attempts_count: number;
  last_sync_at: string | null;
  notice: string;
}

interface QueueItem {
  id: string;
  provisional_reference: string;
  business_name: string;
  buyer_name: string;
  total_amount: string;
  created_at: string;
  sync_attempts_count: number;
  last_sync_at: string | null;
  status: string;
  rejection_reason: string | null;
}

export default function AdminSyncQueuePage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [statusFilter, setStatusFilter] = useState("PENDING_SYNC");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const { data: syncStatus } = useQuery({
    queryKey: ["admin-sync-status"],
    queryFn: () => apiFetch<SyncStatus>("/admin/sync/status"),
    refetchInterval: 8000,
  });

  const params = new URLSearchParams({ page: String(page), page_size: "15" });
  if (statusFilter) params.set("status", statusFilter);
  if (search) params.set("search", search);

  const { data: queueData, isLoading } = useQuery({
    queryKey: ["admin-sync-queue", statusFilter, search, page],
    queryFn: () =>
      apiFetch<{ items: QueueItem[]; total: number; total_pages: number }>(
        `/admin/sync/queue?${params.toString()}`
      ),
    refetchInterval: 8000,
  });

  const refreshAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin-sync-status"] });
    await queryClient.invalidateQueries({ queryKey: ["admin-sync-queue"] });
    await queryClient.invalidateQueries({ queryKey: ["system-status-banner"] });
  };

  const updateSimulator = async (available: boolean, simulation_mode?: string) => {
    try {
      await apiFetch("/admin/sync/service-status", {
        method: "PATCH",
        body: JSON.stringify({ available, simulation_mode }),
      });
      await refreshAll();
      toast({ title: "ZRA Simulator configuration updated", variant: "info" });
    } catch (err) {
      toast({
        title: "Update failed",
        description: err instanceof ApiError ? err.detail : "Error",
        variant: "error",
      });
    }
  };

  const processAll = async () => {
    try {
      const res = await apiFetch<{
        processed_count: number;
        accepted_count: number;
        rejected_count: number;
        temp_failure_count: number;
        skipped_unavailable: boolean;
      }>("/admin/sync/process", {
        method: "POST",
        body: JSON.stringify({ force_retry: true }),
      });
      await refreshAll();
      toast({
        title: res.skipped_unavailable
          ? "Simulated ZRA service is offline"
          : `Processed ${res.processed_count} queue item(s)`,
        description: res.skipped_unavailable
          ? "Enable ZRA Simulator availability to process pending invoices."
          : `Accepted: ${res.accepted_count} | Rejected: ${res.rejected_count} | Temp Failure: ${res.temp_failure_count}`,
        variant: res.skipped_unavailable ? "error" : "success",
      });
    } catch (err) {
      toast({
        title: "Processing error",
        description: err instanceof ApiError ? err.detail : "Error",
        variant: "error",
      });
    }
  };

  const retrySingle = async (invoiceId: string) => {
    try {
      const res = await apiFetch<{
        results: Array<{ new_status: string; error_message?: string }>;
      }>(`/admin/sync/invoices/${invoiceId}/retry`, { method: "POST" });
      await refreshAll();
      const first = res.results[0];
      toast({
        title: `Sync attempt finished: ${first?.new_status || "Done"}`,
        description: first?.error_message || undefined,
        variant: first?.new_status === "SYNCED_SIMULATED" ? "success" : "info",
      });
    } catch (err) {
      toast({
        title: "Retry failed",
        description: err instanceof ApiError ? err.detail : "Error",
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy tracking-tight flex items-center gap-2">
            <RefreshCw className="h-6 w-6 text-brand-orange" />
            ZRA Synchronisation Queue Simulator
          </h1>
          <p className="text-sm text-ink-muted">
            Control simulated ZRA availability, inject failure scenarios, and drain pending invoices.
          </p>
        </div>
        <Button variant="orange" onClick={processAll}>
          <Play className="h-4 w-4" />
          Process All Pending
        </Button>
      </div>

      {/* Simulator Control Panel */}
      <Card>
        <CardHeader>
          <CardTitle>ZRA Simulator Availability &amp; Failure Controls</CardTitle>
          <CardDescription>{syncStatus?.notice}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant={syncStatus?.zra_simulator_available ? "default" : "outline"}
              onClick={() => updateSimulator(true)}
            >
              <Power className="h-4 w-4" />
              Available
            </Button>
            <Button
              variant={!syncStatus?.zra_simulator_available ? "destructive" : "outline"}
              onClick={() => updateSimulator(false)}
            >
              <Power className="h-4 w-4" />
              Unavailable (Outage)
            </Button>

            <select
              value={syncStatus?.simulation_mode || "NORMAL"}
              onChange={(e) =>
                updateSimulator(!!syncStatus?.zra_simulator_available, e.target.value)
              }
              className="h-10 rounded-lg border border-surface-border bg-white px-3 text-sm"
            >
              <option value="NORMAL">Mode: Normal Rules</option>
              <option value="FORCE_ACCEPT">Mode: Force Accept</option>
              <option value="FORCE_REJECT">Mode: Force Reject</option>
              <option value="FORCE_TEMP_FAILURE">Mode: Force Temp Failure</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-4 text-xs">
            <span>
              Pending: <strong className="text-status-warning">{syncStatus?.pending_count ?? 0}</strong>
            </span>
            <span>
              Synced: <strong className="text-status-success">{syncStatus?.synced_count ?? 0}</strong>
            </span>
            <span>
              Rejected: <strong className="text-status-danger">{syncStatus?.rejected_count ?? 0}</strong>
            </span>
            <span className="text-ink-muted">
              Last Run: {formatDateTime(syncStatus?.last_sync_at)}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Queue Filters & Table */}
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row gap-3 border-b border-surface-border">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-3" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search reference or buyer..."
              className="pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-surface-border bg-white px-3 text-sm"
          >
            <option value="">All Queue Records</option>
            <option value="PENDING_SYNC">Pending Sync</option>
            <option value="REJECTED">Rejected</option>
            <option value="SYNCED_SIMULATED">Synced (Simulated)</option>
          </select>
        </CardContent>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-surface-border bg-surface-bg text-left text-xs font-semibold text-ink-muted">
                  <th className="py-3 px-4">Invoice Ref</th>
                  <th className="py-3 px-4">Business</th>
                  <th className="py-3 px-4">Buyer</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Attempts</th>
                  <th className="py-3 px-4">Last Attempt</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-xs text-ink-muted">
                      Loading synchronisation queue...
                    </td>
                  </tr>
                ) : (queueData?.items || []).length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-xs text-ink-muted">
                      No records in this queue filter.
                    </td>
                  </tr>
                ) : (
                  queueData?.items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-navy">
                        <Link
                          href={`/admin/sync-queue/${item.id}`}
                          className="text-brand-blue hover:underline"
                        >
                          {item.provisional_reference}
                        </Link>
                      </td>
                      <td className="py-3 px-4 text-xs">{item.business_name}</td>
                      <td className="py-3 px-4 text-xs">{item.buyer_name}</td>
                      <td className="py-3 px-4 font-semibold tabular-nums text-xs">
                        {formatZMW(item.total_amount)}
                      </td>
                      <td className="py-3 px-4 text-xs">{item.sync_attempts_count}</td>
                      <td className="py-3 px-4 text-xs text-ink-muted whitespace-nowrap">
                        {formatDateTime(item.last_sync_at || item.created_at)}
                      </td>
                      <td className="py-3 px-4">
                        <InvoiceStatusBadge status={item.status} />
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5">
                        {item.status !== "SYNCED_SIMULATED" && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => retrySingle(item.id)}
                          >
                            <RotateCw className="h-3.5 w-3.5" />
                            Process / Retry
                          </Button>
                        )}
                        <Link
                          href={`/admin/sync-queue/${item.id}`}
                          className="text-xs font-semibold text-brand-blue hover:underline ml-2"
                        >
                          Details
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
