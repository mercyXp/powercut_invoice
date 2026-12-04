"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateShort } from "@/lib/utils";
import { useToast } from "@/components/providers";

interface BusinessAdmin {
  id: string;
  business_name: string;
  business_type: string;
  address: string;
  phone_number: string;
  tpin: string;
  verification_status: string;
  is_active: boolean;
  owner_name: string | null;
  owner_email: string | null;
  invoice_count: number;
  created_at: string;
}

export default function AdminBusinessesPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["admin-businesses", search],
    queryFn: () =>
      apiFetch<{ items: BusinessAdmin[]; total: number }>(
        `/admin/businesses?page=1&page_size=50${search ? `&search=${encodeURIComponent(search)}` : ""}`
      ),
  });

  const toggleActive = async (biz: BusinessAdmin) => {
    try {
      await apiFetch(`/admin/businesses/${biz.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !biz.is_active }),
      });
      await queryClient.invalidateQueries({ queryKey: ["admin-businesses"] });
      toast({
        title: `${biz.business_name} ${!biz.is_active ? "activated" : "deactivated"}`,
        variant: "info",
      });
    } catch (err) {
      toast({
        title: "Action failed",
        description: err instanceof ApiError ? err.detail : "Error",
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy tracking-tight flex items-center gap-2">
          <Building2 className="h-6 w-6 text-brand-blue" />
          Registered Businesses
        </h1>
        <p className="text-sm text-ink-muted">
          View all demo businesses, sample taxpayer identifiers, and account activation status.
        </p>
      </div>

      <Card>
        <CardContent className="p-4 border-b border-surface-border">
          <div className="relative max-w-md">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-3" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search business name, TPIN, or phone..."
              className="pl-9"
            />
          </div>
        </CardContent>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-surface-border bg-surface-bg text-left text-xs font-semibold text-ink-muted">
                  <th className="py-3 px-4">Business</th>
                  <th className="py-3 px-4">Owner</th>
                  <th className="py-3 px-4">Sample TPIN</th>
                  <th className="py-3 px-4">USSD Phone</th>
                  <th className="py-3 px-4">Invoices</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-ink-muted">
                      Loading businesses...
                    </td>
                  </tr>
                ) : (
                  (data?.items || []).map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-navy">{b.business_name}</div>
                        <div className="text-xs text-ink-muted">
                          {b.business_type} • Added {formatDateShort(b.created_at)}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-medium text-ink">{b.owner_name || "—"}</div>
                        <div className="text-ink-muted">{b.owner_email || ""}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">
                        <div>{b.tpin}</div>
                        <div className="text-[10px] text-ink-muted">{b.verification_status}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">{b.phone_number}</td>
                      <td className="py-3 px-4 text-xs font-semibold">{b.invoice_count}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium border ${
                            b.is_active
                              ? "bg-green-50 text-green-700 border-green-200"
                              : "bg-red-50 text-red-700 border-red-200"
                          }`}
                        >
                          {b.is_active ? "Active" : "Deactivated"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button variant="outline" size="sm" onClick={() => toggleActive(b)}>
                          {b.is_active ? "Deactivate" : "Activate"}
                        </Button>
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
