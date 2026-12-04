"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, Database, Server, Smartphone, MessageSquare, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";

interface SystemHealth {
  api_status: string;
  database_status: string;
  ussd_simulator_status: string;
  sms_simulator_status: string;
  zra_simulator_status: string;
  zra_simulator_available: boolean;
  simulation_mode: string;
  background_worker_enabled: boolean;
  last_sync_at: string | null;
  pending_queue_depth: number;
  disclaimer: string;
}

export default function AdminMonitoringPage() {
  const { data } = useQuery({
    queryKey: ["admin-system-health"],
    queryFn: () => apiFetch<SystemHealth>("/admin/system-health"),
    refetchInterval: 10000,
  });

  const nodes = [
    { label: "FastAPI Backend API", status: data?.api_status || "—", ok: data?.api_status === "HEALTHY", icon: Server },
    { label: "PostgreSQL Database", status: data?.database_status || "—", ok: data?.database_status === "HEALTHY", icon: Database },
    { label: "USSD Gateway Simulator", status: data?.ussd_simulator_status || "—", ok: true, icon: Smartphone },
    { label: "SMS Gateway Simulator", status: data?.sms_simulator_status || "—", ok: true, icon: MessageSquare },
    {
      label: "Simulated ZRA Endpoint",
      status: data?.zra_simulator_status || "—",
      ok: !!data?.zra_simulator_available,
      icon: RefreshCw,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy tracking-tight flex items-center gap-2">
          <Activity className="h-6 w-6 text-brand-blue" />
          System Monitoring
        </h1>
        <p className="text-sm text-ink-muted">
          Live service diagnostics, background sync worker telemetry, and simulator status.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {nodes.map((n) => (
          <Card key={n.label}>
            <CardContent className="p-5 flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-ink-muted">{n.label}</p>
                <p className="text-base font-bold text-navy mt-1">{n.status}</p>
              </div>
              <div
                className={`h-9 w-9 rounded-lg flex items-center justify-center ${
                  n.ok ? "bg-green-50 text-status-success" : "bg-orange-50 text-brand-orange"
                }`}
              >
                <n.icon className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Background Synchronisation Worker</CardTitle>
          <CardDescription>{data?.disclaimer}</CardDescription>
        </CardHeader>
        <CardContent className="grid sm:grid-cols-3 gap-4 text-sm">
          <div className="rounded-lg border border-surface-border bg-surface-bg p-4">
            <div className="text-xs text-ink-muted">Worker Enabled</div>
            <div className="font-bold text-navy mt-1">
              {data?.background_worker_enabled ? "Yes (Polling Active)" : "Manual Only"}
            </div>
          </div>
          <div className="rounded-lg border border-surface-border bg-surface-bg p-4">
            <div className="text-xs text-ink-muted">Pending Queue Depth</div>
            <div className="font-bold text-status-warning mt-1">
              {data?.pending_queue_depth ?? 0} invoice(s)
            </div>
          </div>
          <div className="rounded-lg border border-surface-border bg-surface-bg p-4">
            <div className="text-xs text-ink-muted">Last Worker Run</div>
            <div className="font-bold text-navy mt-1">{formatDateTime(data?.last_sync_at)}</div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
