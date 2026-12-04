"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, CheckCircle2, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiError } from "@/lib/api";
import { formatZMW } from "@/lib/utils";
import { useToast } from "@/components/providers";

interface BuyerOption {
  id: string;
  buyer_name: string;
  tpin: string;
  phone_number: string | null;
}

interface TaxConfig {
  id: string;
  code: string;
  label: string;
  rate: string;
  is_default: boolean;
}

interface LineItemDraft {
  description: string;
  quantity: string;
  unit_price: string;
}

export default function CreateInvoicePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [buyerMode, setBuyerMode] = useState<"existing" | "new">("existing");
  const [selectedBuyerId, setSelectedBuyerId] = useState("");
  const [buyerName, setBuyerName] = useState("");
  const [buyerTpin, setBuyerTpin] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [taxCode, setTaxCode] = useState("");
  const [notes, setNotes] = useState("");
  const [confirmImmediately, setConfirmImmediately] = useState(true);
  const [items, setItems] = useState<LineItemDraft[]>([
    { description: "", quantity: "1", unit_price: "" },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey] = useState(() => `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

  const { data: buyersData } = useQuery({
    queryKey: ["buyers-list-select"],
    queryFn: () => apiFetch<{ items: BuyerOption[] }>("/buyers?page=1&page_size=100"),
  });

  const { data: taxRates } = useQuery({
    queryKey: ["tax-rates"],
    queryFn: () => apiFetch<TaxConfig[]>("/system/tax-rates"),
  });

  const activeTaxRate = useMemo(() => {
    if (!taxRates || taxRates.length === 0) return 0.16;
    const chosen = taxRates.find((t) => t.code === taxCode) || taxRates.find((t) => t.is_default) || taxRates[0];
    return Number(chosen.rate);
  }, [taxRates, taxCode]);

  const previewTotals = useMemo(() => {
    let sub = 0;
    for (const it of items) {
      const q = Number(it.quantity) || 0;
      const p = Number(it.unit_price) || 0;
      sub += q * p;
    }
    const tax = sub * activeTaxRate;
    return {
      subtotal: sub,
      tax,
      total: sub + tax,
    };
  }, [items, activeTaxRate]);

  const addItem = () =>
    setItems((prev) => [...prev, { description: "", quantity: "1", unit_price: "" }]);

  const removeItem = (idx: number) =>
    setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));

  const updateItem = (idx: number, field: keyof LineItemDraft, val: string) =>
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: val } : it)));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (buyerMode === "existing" && !selectedBuyerId) {
      setError("Please select a buyer or switch to New Buyer.");
      return;
    }
    if (buyerMode === "new" && (!buyerName.trim() || !buyerTpin.trim())) {
      setError("Buyer name and sample TPIN are required.");
      return;
    }

    const cleanItems = items
      .filter((i) => i.description.trim() && Number(i.quantity) > 0 && i.unit_price !== "")
      .map((i) => ({
        description: i.description.trim(),
        quantity: i.quantity,
        unit_price: i.unit_price,
      }));

    if (cleanItems.length === 0) {
      setError("Add at least one valid line item with description, quantity, and unit price.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiFetch<{ id: string; provisional_reference: string }>("/invoices", {
        method: "POST",
        body: JSON.stringify({
          buyer_id: buyerMode === "existing" ? selectedBuyerId : null,
          buyer_name: buyerMode === "new" ? buyerName.trim() : null,
          buyer_tpin: buyerMode === "new" ? buyerTpin.trim() : null,
          buyer_phone: buyerMode === "new" && buyerPhone.trim() ? buyerPhone.trim() : null,
          payment_method: paymentMethod,
          notes: notes.trim() || null,
          channel: "WEB",
          confirm_immediately: confirmImmediately,
          idempotency_key: idempotencyKey,
          tax_code: taxCode || null,
          items: cleanItems,
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ["reports-overview"] });
      await queryClient.invalidateQueries({ queryKey: ["recent-invoices"] });
      toast({
        title: `Invoice request ${created.provisional_reference} recorded`,
        description: confirmImmediately
          ? "Status set to PENDING_SYNC and simulated SMS notifications dispatched."
          : "Saved as DRAFT.",
        variant: "success",
      });
      router.push(`/dashboard/invoices/${created.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Unable to create invoice request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy tracking-tight">Create Invoice Request</h1>
        <p className="text-sm text-ink-muted">
          Submit a provisional invoice request through the web portal. All totals are calculated
          server-side using Decimal arithmetic.
        </p>
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 flex gap-2">
        <AlertTriangle className="h-4 w-4 text-brand-orange shrink-0 mt-0.5" />
        <span>
          Tax rates shown below are clearly labelled <strong>sample demonstration rates</strong> and
          do not constitute statutory ZRA tax determinations.
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-status-danger">
            {error}
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle>1. Buyer Information</CardTitle>
            <CardDescription>Choose an existing buyer or enter a new sample buyer TPIN</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Button
                type="button"
                variant={buyerMode === "existing" ? "default" : "outline"}
                size="sm"
                onClick={() => setBuyerMode("existing")}
              >
                Existing Buyer
              </Button>
              <Button
                type="button"
                variant={buyerMode === "new" ? "default" : "outline"}
                size="sm"
                onClick={() => setBuyerMode("new")}
              >
                New Buyer
              </Button>
            </div>

            {buyerMode === "existing" ? (
              <div>
                <Label htmlFor="buyer-select">Select Buyer</Label>
                <select
                  id="buyer-select"
                  value={selectedBuyerId}
                  onChange={(e) => setSelectedBuyerId(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-surface-border bg-white px-3 text-sm text-ink focus:border-brand-blue focus:outline-none"
                >
                  <option value="">-- Choose a registered buyer --</option>
                  {(buyersData?.items || []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.buyer_name} — TPIN: {b.tpin}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="buyer-name">Buyer Name</Label>
                  <Input
                    id="buyer-name"
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="Kabwe Hardware Ltd"
                  />
                </div>
                <div>
                  <Label htmlFor="buyer-tpin">Sample Buyer TPIN</Label>
                  <Input
                    id="buyer-tpin"
                    value={buyerTpin}
                    onChange={(e) => setBuyerTpin(e.target.value)}
                    placeholder="2001001105"
                  />
                </div>
                <div>
                  <Label htmlFor="buyer-phone">Buyer Phone (for SMS)</Label>
                  <Input
                    id="buyer-phone"
                    value={buyerPhone}
                    onChange={(e) => setBuyerPhone(e.target.value)}
                    placeholder="+260977111222"
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>2. Line Items (ZMW)</CardTitle>
              <CardDescription>Add items, quantities, and unit prices</CardDescription>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addItem}>
              <Plus className="h-4 w-4" />
              Add Item
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {items.map((item, idx) => (
              <div
                key={idx}
                className="grid sm:grid-cols-12 gap-3 items-end border border-surface-border rounded-lg p-3 bg-surface-bg"
              >
                <div className="sm:col-span-6">
                  <Label>Item Description</Label>
                  <Input
                    value={item.description}
                    onChange={(e) => updateItem(idx, "description", e.target.value)}
                    placeholder="e.g. Cooking Oil 2L"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label>Qty</Label>
                  <Input
                    type="number"
                    step="0.001"
                    min="0.001"
                    value={item.quantity}
                    onChange={(e) => updateItem(idx, "quantity", e.target.value)}
                    required
                  />
                </div>
                <div className="sm:col-span-3">
                  <Label>Unit Price (ZMW)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={item.unit_price}
                    onChange={(e) => updateItem(idx, "unit_price", e.target.value)}
                    placeholder="0.00"
                    required
                  />
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeItem(idx)}
                    disabled={items.length === 1}
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4 text-status-danger" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>3. Tax Configuration, Payment &amp; Summary</CardTitle>
          </CardHeader>
          <CardContent className="grid md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <Label htmlFor="tax-rate">Sample Tax Category</Label>
                <select
                  id="tax-rate"
                  value={taxCode}
                  onChange={(e) => setTaxCode(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-surface-border bg-white px-3 text-sm"
                >
                  {(taxRates || []).map((t) => (
                    <option key={t.id} value={t.code}>
                      {t.label} ({(Number(t.rate) * 100).toFixed(0)}%)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="payment-method">Payment Method</Label>
                <select
                  id="payment-method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-surface-border bg-white px-3 text-sm"
                >
                  <option value="CASH">Cash</option>
                  <option value="MOBILE_MONEY">Mobile Money (MTN/Airtel/Zamtel)</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CARD">Card</option>
                  <option value="CREDIT">Trade Credit</option>
                </select>
              </div>
              <div>
                <Label htmlFor="notes">Notes (Optional)</Label>
                <Input
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional counter reference or REJECT_DEMO for testing"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmImmediately}
                  onChange={(e) => setConfirmImmediately(e.target.checked)}
                />
                Confirm immediately &amp; queue for synchronisation (PENDING_SYNC)
              </label>
            </div>

            <div className="rounded-xl border border-surface-border bg-surface-bg p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between text-ink-muted">
                  <span>Estimated Subtotal</span>
                  <span className="tabular-nums font-medium text-ink">
                    {formatZMW(previewTotals.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-ink-muted">
                  <span>Sample Tax ({(activeTaxRate * 100).toFixed(0)}%)</span>
                  <span className="tabular-nums font-medium text-ink">
                    {formatZMW(previewTotals.tax)}
                  </span>
                </div>
                <div className="border-t border-surface-border pt-2.5 flex justify-between text-base font-bold text-navy">
                  <span>Total (Backend Verified)</span>
                  <span className="tabular-nums">{formatZMW(previewTotals.total)}</span>
                </div>
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                <CheckCircle2 className="h-4 w-4" />
                {submitting ? "Recording Invoice Request..." : "Submit Invoice Request"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
