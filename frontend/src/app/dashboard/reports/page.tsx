"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Download } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { formatZMW } from "@/lib/utils";

interface OverviewData {
  total_invoices: number;
  total_invoice_value: string;
  pending_sync_count: number;
  synced_simulated_count: number;
  rejected_count: number;
  ussd_invoices_count: number;
  web_invoices_count: number;
  daily_series: Array<{ date: string; invoice_count: number; total_value: string }>;
  status_distribution: Array<{ status: string; count: number; total_value: string }>;
}

export default function ReportsPage() {
  const { data } = useQuery({
    queryKey: ["reports-page-overview"],
    queryFn: () => apiFetch<OverviewData>("/reports/overview"),
  });

  const exportCsv = () => {
    if (!data?.daily_series) return;
    const rows = [
      ["Date", "Invoice Count", "Total Value (ZMW)"],
      ...data.daily_series.map((d) => [d.date, String(d.invoice_count), d.total_value]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "powercut-invoice-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const series = (data?.daily_series || []).map((d) => ({
    date: d.date,
    count: d.invoice_count,
    value: Number(d.total_value),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy tracking-tight flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-brand-blue" />
            Business Reports &amp; Analytics
          </h1>
          <p className="text-sm text-ink-muted">
            Financial and channel continuity metrics calculated from stored PostgreSQL records.
          </p>
        </div>
        <Button variant="outline" onClick={exportCsv}>
          <Download className="h-4 w-4" />
          Export Daily CSV
        </Button>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-ink-muted">Total Recorded Volume</p>
            <p className="text-2xl font-bold text-navy mt-1">
              {data?.total_invoices ?? 0} Invoices
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-ink-muted">Cumulative ZMW Value</p>
            <p className="text-2xl font-bold text-brand-blue mt-1 tabular-nums">
              {formatZMW(data?.total_invoice_value ?? 0)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-ink-muted">USSD Continuity Share</p>
            <p className="text-2xl font-bold text-brand-orange mt-1">
              {data?.total_invoices
                ? `${Math.round(((data.ussd_invoices_count || 0) / data.total_invoices) * 100)}%`
                : "0%"}{" "}
              ({data?.ussd_invoices_count ?? 0} USSD)
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Daily Revenue Trend (ZMW)</CardTitle>
            <CardDescription>Total provisional invoice amounts over time</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatZMW(Number(v))} />
                <Line type="monotone" dataKey="value" stroke="#2563EB" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Daily Invoice Count</CardTitle>
            <CardDescription>Number of provisional transactions per day</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#F97316" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
