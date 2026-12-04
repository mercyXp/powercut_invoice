"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Settings, Plus, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiError } from "@/lib/api";
import { useToast } from "@/components/providers";

interface TaxConfig {
  id: string;
  code: string;
  label: string;
  rate: string;
  is_default: boolean;
  is_active: boolean;
  notes: string | null;
}

export default function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [form, setForm] = useState({ code: "", label: "", rate: "0.16", is_default: false, notes: "" });

  const { data: taxes } = useQuery({
    queryKey: ["admin-tax-configs"],
    queryFn: () => apiFetch<TaxConfig[]>("/admin/tax-configurations"),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/admin/tax-configurations", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setForm({ code: "", label: "", rate: "0.16", is_default: false, notes: "" });
      await queryClient.invalidateQueries({ queryKey: ["admin-tax-configs"] });
      toast({ title: "Sample tax configuration added", variant: "success" });
    } catch (err) {
      toast({
        title: "Failed to add tax configuration",
        description: err instanceof ApiError ? err.detail : "Error",
        variant: "error",
      });
    }
  };

  const setDefault = async (id: string) => {
    try {
      await apiFetch(`/admin/tax-configurations/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_default: true, is_active: true }),
      });
      await queryClient.invalidateQueries({ queryKey: ["admin-tax-configs"] });
      toast({ title: "Default sample tax rate updated", variant: "success" });
    } catch (err) {
      toast({
        title: "Failed to update",
        description: err instanceof ApiError ? err.detail : "Error",
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-navy tracking-tight flex items-center gap-2">
          <Settings className="h-6 w-6 text-brand-blue" />
          Administrator Tax &amp; System Settings
        </h1>
        <p className="text-sm text-ink-muted">
          Configure sample demonstration tax rates used by backend invoice calculations.
        </p>
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 flex gap-2">
        <AlertTriangle className="h-4 w-4 text-brand-orange shrink-0 mt-0.5" />
        <span>
          <strong>Tax Configuration Disclaimer:</strong> Rates configured here are sample demo rates
          for prototype calculation testing. They do not represent statutory ZRA tax determinations.
        </span>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Configured Sample Tax Rates</CardTitle>
          <CardDescription>Editable only by System Administrators</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-surface-border bg-surface-bg text-left text-xs font-semibold text-ink-muted">
                <th className="py-2.5 px-4">Code</th>
                <th className="py-2.5 px-4">Label</th>
                <th className="py-2.5 px-4">Rate</th>
                <th className="py-2.5 px-4">Default</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {(taxes || []).map((t) => (
                <tr key={t.id}>
                  <td className="py-3 px-4 font-mono text-xs font-semibold">{t.code}</td>
                  <td className="py-3 px-4 text-xs">
                    <div className="font-medium text-ink">{t.label}</div>
                    {t.notes && <div className="text-ink-muted">{t.notes}</div>}
                  </td>
                  <td className="py-3 px-4 text-xs font-semibold tabular-nums">
                    {(Number(t.rate) * 100).toFixed(2)}%
                  </td>
                  <td className="py-3 px-4 text-xs">
                    {t.is_default ? (
                      <span className="rounded-full bg-blue-50 text-brand-blue border border-blue-200 px-2 py-0.5 font-semibold">
                        Default
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {!t.is_default && (
                      <Button variant="outline" size="sm" onClick={() => setDefault(t.id)}>
                        Set Default
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Add Sample Tax Rate</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid sm:grid-cols-3 gap-4 items-end">
            <div>
              <Label>Code</Label>
              <Input
                required
                placeholder="DEMO_TOURISM_LEVY"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
              />
            </div>
            <div>
              <Label>Label</Label>
              <Input
                required
                placeholder="Sample Rate Label"
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
              />
            </div>
            <div>
              <Label>Decimal Rate (e.g. 0.16)</Label>
              <Input
                required
                type="number"
                step="0.0001"
                min="0"
                max="1"
                value={form.rate}
                onChange={(e) => setForm({ ...form, rate: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Notes</Label>
              <Input
                placeholder="Sample rate for demonstration only"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
            <Button type="submit">
              <Plus className="h-4 w-4" />
              Add Rate
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
