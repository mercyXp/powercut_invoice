"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ScrollText, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";

interface AuditEntry {
  id: string;
  actor_name: string | null;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  metadata_json: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export default function AdminAuditLogsPage() {
  const [actionFilter, setActionFilter] = useState("");
  const [page, setPage] = useState(1);

  const params = new URLSearchParams({ page: String(page), page_size: "25" });
  if (actionFilter) params.set("action", actionFilter);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-audit-logs", actionFilter, page],
    queryFn: () =>
      apiFetch<{ items: AuditEntry[]; total: number; total_pages: number }>(
        `/admin/audit-logs?${params.toString()}`
      ),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy tracking-tight flex items-center gap-2">
          <ScrollText className="h-6 w-6 text-brand-blue" />
          Immutable Audit Logs
        </h1>
        <p className="text-sm text-ink-muted">
          Chronological, read-only audit trail of logins, registrations, invoices, syncs, and
          administrator actions.
        </p>
      </div>

      <Card>
        <CardContent className="p-4 border-b border-surface-border">
          <div className="relative max-w-md">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-3" />
            <Input
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
              placeholder="Filter by action (e.g. INVOICE, LOGIN, ZRA)..."
              className="pl-9"
            />
          </div>
        </CardContent>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-surface-border bg-surface-bg text-left text-xs font-semibold text-ink-muted">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Entity</th>
                  <th className="py-3 px-4">IP</th>
                  <th className="py-3 px-4">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-ink-muted">
                      Loading audit logs...
                    </td>
                  </tr>
                ) : (
                  (data?.items || []).map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-xs text-ink-muted whitespace-nowrap">
                        {formatDateTime(log.created_at)}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-medium text-ink">{log.actor_name}</div>
                        <div className="text-ink-muted">{log.actor_email || ""}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-navy">
                        {log.action}
                      </td>
                      <td className="py-3 px-4 text-xs text-ink-muted">
                        <div>{log.entity_type}</div>
                        <div className="font-mono text-[10px] truncate max-w-[140px]">
                          {log.entity_id}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-ink-muted">
                        {log.ip_address || "—"}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-ink-muted max-w-xs truncate">
                        {JSON.stringify(log.metadata_json)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {data && data.total > 0 && (
            <div className="flex items-center justify-between border-t border-surface-border px-4 py-3 text-xs text-ink-muted">
              <span>
                Page {page} of {data.total_pages} ({data.total} events)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Prev
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
