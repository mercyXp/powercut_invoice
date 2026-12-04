"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Trash2, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateShort } from "@/lib/utils";
import { useToast } from "@/components/providers";

interface Buyer {
  id: string;
  buyer_name: string;
  tpin: string;
  phone_number: string | null;
  email: string | null;
  created_at: string;
}

export default function BuyersPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ buyer_name: "", tpin: "", phone_number: "", email: "" });
  const [submitting, setSubmitting] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["buyers", search],
    queryFn: () =>
      apiFetch<{ items: Buyer[]; total: number }>(
        `/buyers?page=1&page_size=50${search ? `&search=${encodeURIComponent(search)}` : ""}`
      ),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch("/buyers", {
        method: "POST",
        body: JSON.stringify({
          buyer_name: form.buyer_name,
          tpin: form.tpin,
          phone_number: form.phone_number || null,
          email: form.email || null,
        }),
      });
      setForm({ buyer_name: "", tpin: "", phone_number: "", email: "" });
      setShowAdd(false);
      await queryClient.invalidateQueries({ queryKey: ["buyers"] });
      toast({ title: "Buyer added to directory", variant: "success" });
    } catch (err) {
      toast({
        title: "Failed to add buyer",
        description: err instanceof ApiError ? err.detail : "Error",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (buyer: Buyer) => {
    if (!confirm(`Delete buyer ${buyer.buyer_name}?`)) return;
    try {
      await apiFetch(`/buyers/${buyer.id}`, { method: "DELETE" });
      await queryClient.invalidateQueries({ queryKey: ["buyers"] });
      toast({ title: "Buyer removed", variant: "info" });
    } catch (err) {
      toast({
        title: "Cannot delete buyer",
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
            <Users className="h-6 w-6 text-brand-blue" />
            Buyer Directory
          </h1>
          <p className="text-sm text-ink-muted">
            Manage saved customer TPINs and phone numbers for faster web &amp; USSD invoicing.
          </p>
        </div>
        <Button onClick={() => setShowAdd((s) => !s)}>
          <Plus className="h-4 w-4" />
          Add Buyer
        </Button>
      </div>

      {showAdd && (
        <Card>
          <CardHeader>
            <CardTitle>New Buyer Record (Sample Data)</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
              <div>
                <Label>Buyer Name</Label>
                <Input
                  required
                  value={form.buyer_name}
                  onChange={(e) => setForm({ ...form, buyer_name: e.target.value })}
                  placeholder="Ndola Timber Co."
                />
              </div>
              <div>
                <Label>Sample TPIN</Label>
                <Input
                  required
                  value={form.tpin}
                  onChange={(e) => setForm({ ...form, tpin: e.target.value })}
                  placeholder="2005551234"
                />
              </div>
              <div>
                <Label>Phone Number (SMS)</Label>
                <Input
                  value={form.phone_number}
                  onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
                  placeholder="+260977123456"
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={submitting} className="flex-1">
                  {submitting ? "Saving..." : "Save Buyer"}
                </Button>
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-4 border-b border-surface-border">
          <div className="relative max-w-md">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-3" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search buyer name, TPIN, or phone..."
              className="pl-9"
            />
          </div>
        </CardContent>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-surface-border bg-surface-bg text-left text-xs font-semibold text-ink-muted">
                  <th className="py-3 px-4">Buyer Name</th>
                  <th className="py-3 px-4">Sample TPIN</th>
                  <th className="py-3 px-4">Phone Number</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Added</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-ink-muted">
                      Loading buyers...
                    </td>
                  </tr>
                ) : (data?.items || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-ink-muted">
                      No buyers found.
                    </td>
                  </tr>
                ) : (
                  data?.items.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-medium text-ink">{b.buyer_name}</td>
                      <td className="py-3 px-4 font-mono text-xs">{b.tpin}</td>
                      <td className="py-3 px-4 text-xs text-ink-muted">{b.phone_number || "—"}</td>
                      <td className="py-3 px-4 text-xs text-ink-muted">{b.email || "—"}</td>
                      <td className="py-3 px-4 text-xs text-ink-muted">
                        {formatDateShort(b.created_at)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(b)}
                          className="text-status-danger hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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
