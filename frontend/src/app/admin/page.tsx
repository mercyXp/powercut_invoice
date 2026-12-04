"use client";

import React from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Users,
  FileText,
  Clock,
  CheckCircle2,
  XCircle,
  Wallet,
  AlertOctagon,
  Play,
  Power,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateTime, formatZMW } from "@/lib/utils";
import { useToast } from "@/components/providers";

interface AdminDashboardData {
  registered_businesses: number;
  registered_users: number;
  total_invoices: number;
  pending_sync_count: number;
  synced_simulated_count: number;
  rejected_count: number;
  total_invoice_value: string;
  failed_attempts_count: number;
  zra_simulator_available: boolean;
  simulation_mode: string;
  last_sync_at: string | null;
}

export default function AdminOverviewPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => apiFetch<AdminDashboardData>("/admin/dashboard"),
    refetchInterval: 10000,
  });

  const refreshAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    await queryClient.invalidateQueries({ queryKey: ["system-status-banner"] });
  };

  const toggleZra = async (available: boolean) => {
    try {
      await apiFetch("/admin/sync/service-status", {
        method: "PATCH",
        body: JSON.stringify({ available }),
      });
      await refreshAll();
      toast({
        title: available ? "ZRA Simulator Enabled" : "ZRA Simulator Set Offline",
        description: available
          ? "Pending invoices can now be processed by the sync worker."
          : "Outage simulation active: new invoices stay PENDING_SYNC.",
        variant: "info",
      });
    } catch (err) {
      toast({
        title: "Failed to toggle simulator",
        description: err instanceof ApiError ? err.detail : "Error",
        variant: "error",
      });
    }
  };

  const applyDemoScenario = async (scenario: "NORMAL" | "OUTAGE" | "REJECTION" | "TEMP_FAILURE") => {
    try {
      await apiFetch("/admin/demo-scenario", {
        method: "POST",
        body: JSON.stringify({ scenario }),
      });
      await refreshAll();
      toast({
        title: `Demonstration Scenario: ${scenario}`,
        description: "Simulator state updated across dashboards.",
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Scenario switch failed",
        description: err instanceof ApiError ? err.detail : "Error",
        variant: "error",
      });
    }
  };

  const processPending = async () => {
    try {
      const res = await apiFetch<{
        processed_count: number;
        accepted_count: number;
        rejected_count: number;
        temp_failure_count: number;
        skipped_unavailable: boolean;
      }>("/admin/sync/process", {
        method: "POST",
        body: JSON.stringify({}),
      });
      await refreshAll();
      if (res.skipped_unavailable) {
        toast({
          title: "ZRA Simulator is Offline",
          description: "Enable ZRA Simulator availability first to process pending records.",
          variant: "error",
        });
      } else {
        toast({
          title: `Processed ${res.processed_count} pending invoice(s)`,
          description: `Accepted: ${res.accepted_count}, Rejected: ${res.rejected_count}, Temp Failure: ${res.temp_failure_count}`,
          variant: "success",
        });
      }
    } catch (err) {
      toast({
        title: "Sync worker error",
        description: err instanceof ApiError ? err.detail : "Error",
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy tracking-tight">Administration Overview</h1>
          <p className="text-sm text-ink-muted">
            Monitor businesses, pending synchronisation queues, and ZRA simulator controls.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={data?.zra_simulator_available ? "destructive" : "default"}
            onClick={() => toggleZra(!data?.zra_simulator_available)}
          >
            <Power className="h-4 w-4" />
            {data?.zra_simulator_available
              ? "Simulate ZRA Outage"
              : "Bring ZRA Simulator Online"}
          </Button>
          <Button variant="orange" onClick={processPending}>
            <Play className="h-4 w-4" />
            Process Pending Queue
          </Button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Registered Businesses", val: data?.registered_businesses ?? 0, icon: Building2 },
          { label: "Registered Users", val: data?.registered_users ?? 0, icon: Users },
          { label: "Total Invoices", val: data?.total_invoices ?? 0, icon: FileText },
          { label: "Total Value", val: formatZMW(data?.total_invoice_value ?? 0), icon: Wallet },
          { label: "Pending Synchronisation", val: data?.pending_sync_count ?? 0, icon: Clock },
          { label: "Synced (Simulated)", val: data?.synced_simulated_count ?? 0, icon: CheckCircle2 },
          { label: "Rejected Transactions", val: data?.rejected_count ?? 0, icon: XCircle },
          { label: "Failed Sync Attempts", val: data?.failed_attempts_count ?? 0, icon: AlertOctagon },
        ].map((k) => (
          <Card key={k.label}>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-ink-muted">{k.label}</p>
                <p className="text-xl font-bold text-navy mt-1 tabular-nums">
                  {isLoading ? "—" : k.val}
                </p>
              </div>
              <div className="h-9 w-9 rounded-lg bg-slate-100 text-navy flex items-center justify-center">
                <k.icon className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Demonstration Mode Control Center */}
      <Card className="border-2 border-brand-orange/40">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-navy">
                <Sparkles className="h-5 w-5 text-brand-orange" />
                Guided Hackathon Demonstration Mode
              </CardTitle>
              <CardDescription>
                One-click controls to switch between outage, normal acceptance, temporary failure,
                and rejection scenarios without editing the database.
              </CardDescription>
            </div>
            <div className="text-xs font-semibold px-3 py-1 rounded-full bg-slate-100 text-navy">
              Active Mode: {data?.zra_simulator_available ? data.simulation_mode : "OUTAGE (OFFLINE)"}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Button
              variant={
                data?.zra_simulator_available && data?.simulation_mode === "NORMAL"
                  ? "default"
                  : "outline"
              }
              className="justify-start h-auto py-3 px-4 flex-col items-start text-left"
              onClick={() => applyDemoScenario("NORMAL")}
            >
              <span className="font-semibold text-xs">Scenario A: Normal Online</span>
              <span className="text-[11px] opacity-80 font-normal mt-0.5">
                ZRA simulator available, accepts valid invoices
              </span>
            </Button>

            <Button
              variant={!data?.zra_simulator_available ? "orange" : "outline"}
              className="justify-start h-auto py-3 px-4 flex-col items-start text-left"
              onClick={() => applyDemoScenario("OUTAGE")}
            >
              <span className="font-semibold text-xs">Scenario B: Power / ZRA Outage</span>
              <span className="text-[11px] opacity-80 font-normal mt-0.5">
                ZRA unavailable; USSD invoices queue as PENDING_SYNC
              </span>
            </Button>

            <Button
              variant={
                data?.zra_simulator_available && data?.simulation_mode === "FORCE_REJECT"
                  ? "destructive"
                  : "outline"
              }
              className="justify-start h-auto py-3 px-4 flex-col items-start text-left"
              onClick={() => applyDemoScenario("REJECTION")}
            >
              <span className="font-semibold text-xs">Scenario C: Rejection Simulation</span>
              <span className="text-[11px] opacity-80 font-normal mt-0.5">
                Next sync returns validation error &amp; REJECTED status
              </span>
            </Button>

            <Button
              variant={
                data?.zra_simulator_available && data?.simulation_mode === "FORCE_TEMP_FAILURE"
                  ? "secondary"
                  : "outline"
              }
              className="justify-start h-auto py-3 px-4 flex-col items-start text-left"
              onClick={() => applyDemoScenario("TEMP_FAILURE")}
            >
              <span className="font-semibold text-xs">Resilience: Temp Timeout</span>
              <span className="text-[11px] opacity-80 font-normal mt-0.5">
                Simulates transient timeout with backoff &amp; retry
              </span>
            </Button>
          </div>

          <div className="rounded-lg border border-surface-border bg-surface-bg p-4 text-xs text-ink-muted flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 text-brand-orange shrink-0 mt-0.5" />
              <span>
                Last sync worker run: <strong>{formatDateTime(data?.last_sync_at)}</strong>. Visit{" "}
                <Link href="/admin/sync-queue" className="text-brand-blue font-semibold hover:underline">
                  Sync Queue
                </Link>{" "}
                to inspect or retry individual transactions.
              </span>
            </div>
            <Link href="/dashboard/ussd-simulator">
              <Button variant="outline" size="sm">
                Launch USSD Simulator
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
