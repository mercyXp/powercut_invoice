"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Search, FilePlus2, Smartphone, ChevronLeft, ChevronRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
  items_count: number;
  subtotal: string;
  tax_amount: string;
  total_amount: string;
  created_at: string;
}

interface PaginatedInvoices {
  items: InvoiceRow[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export default function InvoicesListPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [channel, setChannel] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [page, setPage] = useState(1);

  const queryParams = new URLSearchParams({
    page: String(page),
    page_size: "12",
  });
  if (search.trim()) queryParams.set("search", search.trim());
  if (status) queryParams.set("status", status);
  if (channel) queryParams.set("channel", channel);
  if (minAmount) queryParams.set("min_amount", minAmount);
  if (maxAmount) queryParams.set("max_amount", maxAmount);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["invoices-list", search, status, channel, minAmount, maxAmount, page],
    queryFn: () => apiFetch<PaginatedInvoices>(`/invoices?${queryParams.toString()}`),
    refetchInterval: 15000,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy tracking-tight">Provisional Invoices</h1>
          <p className="text-sm text-ink-muted">
            Search, filter, and inspect invoice requests across Web and USSD channels.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/ussd-simulator">
            <Button variant="outline" size="sm">
              <Smartphone className="h-4 w-4" />
              USSD Simulator
            </Button>
          </Link>
          <Link href="/dashboard/create-invoice">
            <Button size="sm">
              <FilePlus2 className="h-4 w-4" />
              Create Invoice
            </Button>
          </Link>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-3" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search reference, buyer, or TPIN..."
              className="pl-9"
            />
          </div>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-surface-border bg-white px-3 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="PENDING_SYNC">Pending Sync</option>
            <option value="SYNCED_SIMULATED">Synced (Simulated)</option>
            <option value="REJECTED">Rejected</option>
            <option value="DRAFT">Draft</option>
          </select>
          <select
            value={channel}
            onChange={(e) => {
              setChannel(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-surface-border bg-white px-3 text-sm"
          >
            <option value="">All Channels</option>
            <option value="USSD">USSD</option>
            <option value="WEB">WEB</option>
          </select>
          <Input
            type="number"
            placeholder="Min ZMW"
            value={minAmount}
            onChange={(e) => {
              setMinAmount(e.target.value);
              setPage(1);
            }}
          />
          <Input
            type="number"
            placeholder="Max ZMW"
            value={maxAmount}
            onChange={(e) => {
              setMaxAmount(e.target.value);
              setPage(1);
            }}
          />
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {isError ? (
            <div className="p-8 text-center text-sm text-status-danger">
              Unable to load invoices. Please refresh or check API connection.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-surface-border bg-surface-bg text-left text-xs font-semibold text-ink-muted">
                    <th className="py-3 px-4">Provisional Ref</th>
                    <th className="py-3 px-4">Buyer</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Items</th>
                    <th className="py-3 px-4">Subtotal</th>
                    <th className="py-3 px-4">Tax</th>
                    <th className="py-3 px-4">Total</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {isLoading ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-xs text-ink-muted">
                        Loading invoices...
                      </td>
                    </tr>
                  ) : (data?.items || []).length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-xs text-ink-muted">
                        No matching provisional invoice requests found.
                      </td>
                    </tr>
                  ) : (
                    data?.items.map((inv) => (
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
                        <td className="py-3 px-4 text-xs text-ink-muted">{inv.items_count}</td>
                        <td className="py-3 px-4 tabular-nums text-xs text-ink">
                          {formatZMW(inv.subtotal)}
                        </td>
                        <td className="py-3 px-4 tabular-nums text-xs text-ink-muted">
                          {formatZMW(inv.tax_amount)}
                        </td>
                        <td className="py-3 px-4 tabular-nums font-semibold text-navy whitespace-nowrap">
                          {formatZMW(inv.total_amount)}
                        </td>
                        <td className="py-3 px-4">
                          <InvoiceStatusBadge status={inv.status} />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Link
                            href={`/dashboard/invoices/${inv.id}`}
                            className="text-xs font-semibold text-brand-blue hover:underline"
                          >
                            Details &amp; Print
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {data && data.total > 0 && (
            <div className="flex items-center justify-between border-t border-surface-border px-4 py-3 text-xs text-ink-muted">
              <span>
                Showing page {data.page} of {data.total_pages} ({data.total} total)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" /> Prev
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
