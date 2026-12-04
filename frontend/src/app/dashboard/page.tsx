"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  FileText,
  Clock,
  CheckCircle2,
  XCircle,
  Wallet,
  Smartphone,
  FilePlus2,
  Server,
  MessageSquare,
  RefreshCw,
  ArrowUpRight,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChannelBadge, InvoiceStatusBadge } from "@/components/StatusBadge";
import { apiFetch } from "@/lib/api";
import { formatDateTime, formatZMW } from "@/lib/utils";

interface ReportOverview {
  total_invoices: number;
  total_invoice_value: string;
  pending_sync_count: number;
  synced_simulated_count: number;
  rejected_count: number;
  ussd_invoices_count: number;
  web_invoices_count: number;
  daily_series: Array<{ date: string; invoice_count: number; total_value: string }>;
  status_distribution: Array<{ status: string; count: number; total_value: string }>;
  channel_distribution: Array<{ channel: string; count: number; total_value: string }>;
}

interface InvoiceListResponse {
  items: Array<{
    id: string;
    provisional_reference: string;
    buyer_name: string;
    buyer_tpin: string;
    channel: string;
    payment_method: string | null;
    total_amount: string;
    status: string;
    created_at: string;
  }>;
}

interface SystemStatusResponse {
  powercut_service: string;
  zra_simulator_status: string;
  zra_simulator_available: boolean;
  simulation_mode: string;
  ussd_simulator_status: string;
  sms_simulator_status: string;
  last_sync_at: string | null;
  disclaimer: string;
}

const PIE_COLORS: Record<string, string> = {
  SYNCED_SIMULATED: "#16A34A",
  PENDING_SYNC: "#F59E0B",
  REJECTED: "#DC2626",
  DRAFT: "#64748B",
  CANCELLED: "#94A3B8",
};

export default function BusinessOverviewPage() {
  const { data: overview, isLoading: loadingOverview } = useQuery({
    queryKey: ["reports-overview"],
    queryFn: () => apiFetch<ReportOverview>("/reports/overview"),
    refetchInterval: 15000,
  });

  const { data: recentInvoices } = useQuery({
    queryKey: ["recent-invoices"],
    queryFn: () => apiFetch<InvoiceListResponse>("/invoices?page=1&page_size=6"),
    refetchInterval: 15000,
  });

  const { data: sysStatus } = useQuery({
    queryKey: ["system-status"],
    queryFn: () => apiFetch<SystemStatusResponse>("/system/status"),
    refetchInterval: 15000,
  });

  const chartSeries = (overview?.daily_series || []).map((d) => ({
    date: d.date.slice(5),
    count: d.invoice_count,
    value: Number(d.total_value),
  }));

  const statusData = (overview?.status_distribution || []).map((s) => ({
    name: s.status.replace("_", " "),
    rawStatus: s.status,
    count: s.count,
  }));

  const channelData = (overview?.channel_distribution || []).map((c) => ({
    channel: c.channel,
    count: c.count,
    value: Number(c.total_value),
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy tracking-tight">Business Overview</h1>
          <p className="text-sm text-ink-muted">
            Real-time provisional invoice queue, continuity channel activity, and simulated sync
            status.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/dashboard/ussd-simulator">
            <Button variant="orange">
              <Smartphone className="h-4 w-4" />
              Open USSD Simulator
            </Button>
          </Link>
          <Link href="/dashboard/create-invoice">
            <Button>
              <FilePlus2 className="h-4 w-4" />
              Create Invoice
            </Button>
          </Link>
        </div>
      </div>

      {/* 5 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          {
            label: "Total Invoices",
            value: loadingOverview ? "—" : String(overview?.total_invoices ?? 0),
            icon: FileText,
            color: "text-navy bg-slate-100",
          },
          {
            label: "Total Invoice Value",
            value: loadingOverview ? "—" : formatZMW(overview?.total_invoice_value ?? 0),
            icon: Wallet,
            color: "text-brand-blue bg-blue-50",
          },
          {
            label: "Pending Sync",
            value: loadingOverview ? "—" : String(overview?.pending_sync_count ?? 0),
            icon: Clock,
            color: "text-status-warning bg-amber-50",
          },
          {
            label: "Synced (Simulated)",
            value: loadingOverview ? "—" : String(overview?.synced_simulated_count ?? 0),
            icon: CheckCircle2,
            color: "text-status-success bg-green-50",
          },
          {
            label: "Rejected Invoices",
            value: loadingOverview ? "—" : String(overview?.rejected_count ?? 0),
            icon: XCircle,
            color: "text-status-danger bg-red-50",
          },
        ].map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="p-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-ink-muted">{kpi.label}</p>
                <p className="text-xl font-bold text-navy mt-1 tabular-nums">{kpi.value}</p>
              </div>
              <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${kpi.color}`}>
                <kpi.icon className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Invoice Value Over Time (ZMW)</CardTitle>
            <CardDescription>Daily cumulative invoice value calculated from database records</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748B" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                <Tooltip formatter={(val) => formatZMW(Number(val))} />
                <Area
                  type="monotone"
                  dataKey="value"
                  name="Value (ZMW)"
                  stroke="#FF7900"
                  fill="#FFEDD5"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invoice Volume Over Time</CardTitle>
            <CardDescription>Number of provisional invoice requests recorded per day</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748B" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                <Tooltip />
                <Bar dataKey="count" name="Invoices" fill="#0B0B0D" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invoice Status Distribution</CardTitle>
            <CardDescription>Breakdown across pending, simulated synced, and rejected states</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {statusData.map((entry) => (
                    <Cell
                      key={entry.rawStatus}
                      fill={PIE_COLORS[entry.rawStatus] || "#64748B"}
                    />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Submission Channel Activity</CardTitle>
            <CardDescription>USSD mobile continuity channel vs Web portal submissions</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={channelData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                <YAxis type="category" dataKey="channel" tick={{ fontSize: 12, fill: "#172033" }} />
                <Tooltip />
                <Bar dataKey="count" name="Invoice Count" fill="#FF7900" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Recent Invoices & System Status */}
      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Invoices</CardTitle>
              <CardDescription>Latest provisional invoice requests for your business</CardDescription>
            </div>
            <Link
              href="/dashboard/invoices"
              className="text-xs font-semibold text-brand-blue hover:underline inline-flex items-center gap-1"
            >
              View All <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-surface-border bg-surface-bg text-left text-xs font-semibold text-ink-muted">
                    <th className="py-2.5 px-4">Reference</th>
                    <th className="py-2.5 px-4">Buyer</th>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Amount</th>
                    <th className="py-2.5 px-4">Method</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {(recentInvoices?.items || []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-ink-muted">
                        No invoice requests recorded yet. Create one via Web or the USSD Simulator.
                      </td>
                    </tr>
                  ) : (
                    recentInvoices?.items.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-navy">
                          <div>{inv.provisional_reference}</div>
                          <div className="mt-1">
                            <ChannelBadge channel={inv.channel} />
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-ink">{inv.buyer_name}</div>
                          <div className="text-xs text-ink-muted">TPIN: {inv.buyer_tpin}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-ink-muted whitespace-nowrap">
                          {formatDateTime(inv.created_at)}
                        </td>
                        <td className="py-3 px-4 font-semibold tabular-nums text-navy whitespace-nowrap">
                          {formatZMW(inv.total_amount)}
                        </td>
                        <td className="py-3 px-4 text-xs text-ink-muted">
                          {inv.payment_method || "—"}
                        </td>
                        <td className="py-3 px-4">
                          <InvoiceStatusBadge status={inv.status} />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Link
                            href={`/dashboard/invoices/${inv.id}`}
                            className="text-xs font-semibold text-brand-blue hover:underline"
                          >
                            View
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

        {/* System Status Panel */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>System &amp; Simulator Status</CardTitle>
            <CardDescription>Live prototype connectivity &amp; simulator channels</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              {
                label: "PowerCut Invoice Service",
                status: sysStatus?.powercut_service || "ONLINE",
                ok: true,
                icon: Server,
              },
              {
                label: "Simulated ZRA Service",
                status: sysStatus?.zra_simulator_available
                  ? "AVAILABLE (SIMULATED)"
                  : "UNAVAILABLE (SIMULATED)",
                ok: !!sysStatus?.zra_simulator_available,
                icon: RefreshCw,
              },
              {
                label: "USSD Simulator Gateway",
                status: sysStatus?.ussd_simulator_status || "ACTIVE_SIMULATED",
                ok: true,
                icon: Smartphone,
              },
              {
                label: "SMS Simulator Gateway",
                status: sysStatus?.sms_simulator_status || "ACTIVE_SIMULATED",
                ok: true,
                icon: MessageSquare,
              },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between rounded-lg border border-surface-border bg-surface-bg p-3"
              >
                <div className="flex items-center gap-2.5">
                  <row.icon className="h-4 w-4 text-navy" />
                  <span className="text-xs font-medium text-ink">{row.label}</span>
                </div>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                    row.ok
                      ? "bg-green-100 text-green-800"
                      : "bg-orange-100 text-orange-800"
                  }`}
                >
                  {row.status}
                </span>
              </div>
            ))}

            <div className="rounded-lg border border-surface-border p-3 text-xs space-y-1">
              <div className="text-ink-muted">Last Synchronisation Attempt</div>
              <div className="font-semibold text-navy">
                {formatDateTime(sysStatus?.last_sync_at)}
              </div>
              <div className="text-[11px] text-ink-muted pt-1">
                {sysStatus?.disclaimer}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
