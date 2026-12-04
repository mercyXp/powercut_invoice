"use client";

import React, { useEffect, useState } from "react";
import { Settings, Save } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/providers";

export default function BusinessSettingsPage() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const biz = user?.business;
  const isOwnerOrAdmin = user?.role === "BUSINESS_OWNER" || user?.role === "SYSTEM_ADMIN";

  const [form, setForm] = useState({
    business_name: "",
    business_type: "",
    address: "",
    phone_number: "",
    email: "",
    tpin: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (biz) {
      setForm({
        business_name: biz.business_name,
        business_type: biz.business_type,
        address: biz.address,
        phone_number: biz.phone_number,
        email: biz.email || "",
        tpin: biz.tpin,
      });
    }
  }, [biz]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!biz) return;
    setSaving(true);
    try {
      await apiFetch(`/businesses/${biz.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          ...form,
          email: form.email || null,
        }),
      });
      await refreshUser();
      toast({ title: "Business settings updated", variant: "success" });
    } catch (err) {
      toast({
        title: "Update failed",
        description: err instanceof ApiError ? err.detail : "Permission denied or invalid input",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy tracking-tight flex items-center gap-2">
          <Settings className="h-6 w-6 text-brand-blue" />
          Business Settings
        </h1>
        <p className="text-sm text-ink-muted">
          Manage your business profile, USSD registered phone number, and sample taxpayer details.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{biz?.business_name || "Business Profile"}</CardTitle>
          <CardDescription>
            Verification status: {biz?.verification_status || "DEMO_SAMPLE"} (Prototype only)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label>Business Name</Label>
                <Input
                  disabled={!isOwnerOrAdmin}
                  value={form.business_name}
                  onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                />
              </div>
              <div>
                <Label>Business Type</Label>
                <Input
                  disabled={!isOwnerOrAdmin}
                  value={form.business_type}
                  onChange={(e) => setForm({ ...form, business_type: e.target.value })}
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label>Sample TPIN (Demo Only)</Label>
                <Input
                  disabled={!isOwnerOrAdmin}
                  value={form.tpin}
                  onChange={(e) => setForm({ ...form, tpin: e.target.value })}
                />
              </div>
              <div>
                <Label>Registered USSD Phone Number</Label>
                <Input
                  disabled={!isOwnerOrAdmin}
                  value={form.phone_number}
                  onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label>Business Address</Label>
              <Input
                disabled={!isOwnerOrAdmin}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <div>
              <Label>Business Email</Label>
              <Input
                disabled={!isOwnerOrAdmin}
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            {isOwnerOrAdmin ? (
              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            ) : (
              <p className="text-xs text-ink-muted">
                Business Operator accounts have read-only access to business configuration.
              </p>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
