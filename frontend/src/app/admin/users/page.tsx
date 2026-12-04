"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Users, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateShort } from "@/lib/utils";
import { useToast } from "@/components/providers";

interface AdminUser {
  id: string;
  full_name: string;
  email: string;
  phone_number: string;
  role: string;
  is_active: boolean;
  business_name: string | null;
  created_at: string;
}

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["admin-users", search],
    queryFn: () =>
      apiFetch<{ items: AdminUser[]; total: number }>(
        `/admin/users?page=1&page_size=50${search ? `&search=${encodeURIComponent(search)}` : ""}`
      ),
  });

  const updateUser = async (userId: string, body: { role?: string; is_active?: boolean }) => {
    try {
      await apiFetch(`/admin/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast({ title: "User updated", variant: "success" });
    } catch (err) {
      toast({
        title: "Update failed",
        description: err instanceof ApiError ? err.detail : "Error",
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy tracking-tight flex items-center gap-2">
          <Users className="h-6 w-6 text-brand-blue" />
          User &amp; Role Management
        </h1>
        <p className="text-sm text-ink-muted">
          Manage platform users, role-based access assignments, and account status.
        </p>
      </div>

      <Card>
        <CardContent className="p-4 border-b border-surface-border">
          <div className="relative max-w-md">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-3" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user name, email, or phone..."
              className="pl-9"
            />
          </div>
        </CardContent>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-surface-border bg-surface-bg text-left text-xs font-semibold text-ink-muted">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Business</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-ink-muted">
                      Loading users...
                    </td>
                  </tr>
                ) : (
                  (data?.items || []).map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-navy">{u.full_name}</div>
                        <div className="text-xs text-ink-muted">
                          {u.email} • {formatDateShort(u.created_at)}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">{u.phone_number}</td>
                      <td className="py-3 px-4 text-xs text-ink-muted">
                        {u.business_name || "—"}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={u.role}
                          onChange={(e) => updateUser(u.id, { role: e.target.value })}
                          className="h-8 rounded-md border border-surface-border bg-white px-2 text-xs"
                        >
                          <option value="BUSINESS_OWNER">BUSINESS_OWNER</option>
                          <option value="BUSINESS_OPERATOR">BUSINESS_OPERATOR</option>
                          <option value="SYSTEM_ADMIN">SYSTEM_ADMIN</option>
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium border ${
                            u.is_active
                              ? "bg-green-50 text-green-700 border-green-200"
                              : "bg-red-50 text-red-700 border-red-200"
                          }`}
                        >
                          {u.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => updateUser(u.id, { is_active: !u.is_active })}
                        >
                          {u.is_active ? "Deactivate" : "Activate"}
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
