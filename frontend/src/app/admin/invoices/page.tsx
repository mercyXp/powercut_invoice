"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { FileText, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ChannelBadge, InvoiceStatusBadge } from "@/components/StatusBadge";
import { apiFetch } from "@/lib/api";
import { formatDateTime, formatZMW } from "@/lib/utils";

interface InvoiceRow {
  id: string;
  provisional_reference: string;
  business_name: string;
  buyer_name: string;
  buyer_tpin: string;
  channel: string;
  status: string;
  total_amount: string;
  created_at: string;
}

export default function AdminAllInvoicesPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");

  const params = new URLSearchParams({ page: "1", page_size: "50" });
  if (search) params.set("search", search);
  if (status) params.set("status", status);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-all-invoices", search, status],
    queryFn: () => apiFetch<{ items: InvoiceRow[]; total: number }>(`/invoices?${params.toString()}`),
    refetchInterval: 15000,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy tracking-tight flex items-center gap-2">
          <FileText className="h-6 w-6 text-brand-blue" />
          All Platform Invoices
        </h1>
        <p className="text-sm text-ink-muted">
          Cross-business provisional invoice ledger visible to system administrators.
        </p>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row gap-3 border-b border-surface-border">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-3" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search provisional reference, buyer name, or TPIN..."
              className="pl-9"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-10 rounded-lg border border-surface-border bg-white px-3 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="PENDING_SYNC">Pending Sync</option>
            <option value="SYNCED_SIMULATED">Synced (Simulated)</option>
            <option value="REJECTED">Rejected</option>
            <option value="DRAFT">Draft</option>
          </select>
        </CardContent>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-surface-border bg-surface-bg text-left text-xs font-semibold text-ink-muted">
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Business</th>
                  <th className="py-3 px-4">Buyer</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Total</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-ink-muted">
                      Loading invoices...
                    </td>
                  </tr>
                ) : (
                  (data?.items || []).map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-navy">
                        <div>{inv.provisional_reference}</div>
                        <div className="mt-1">
                          <ChannelBadge channel={inv.channel} />
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-ink">
                        {inv.business_name}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-medium text-ink">{inv.buyer_name}</div>
                        <div className="text-ink-muted">TPIN: {inv.buyer_tpin}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-ink-muted whitespace-nowrap">
                        {formatDateTime(inv.created_at)}
                      </td>
                      <td className="py-3 px-4 font-semibold tabular-nums text-navy whitespace-nowrap">
                        {formatZMW(inv.total_amount)}
                      </td>
                      <td className="py-3 px-4">
                        <InvoiceStatusBadge status={inv.status} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Link
                          href={`/admin/sync-queue/${inv.id}`}
                          className="text-xs font-semibold text-brand-blue hover:underline"
                        >
                          Sync &amp; Payload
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
