"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ArrowRight, ArrowLeft, ShieldAlert } from "lucide-react";
import { PowerCutLogo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/providers";

const STEPS = [
  "Personal Details",
  "Business Details",
  "Taxpayer Information",
  "Business Contact Details",
  "Confirmation",
];

export default function OnboardingPage() {
  const router = useRouter();
  const { user, loading, refreshUser } = useAuth();
  const { toast } = useToast();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    full_name: "",
    phone_number: "",
    business_name: "",
    business_type: "",
    tpin: "",
    address: "",
    business_phone: "",
    business_email: "",
  });

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    } else if (user) {
      setForm({
        full_name: user.full_name || "",
        phone_number: user.phone_number || "",
        business_name: user.business?.business_name || "",
        business_type: user.business?.business_type || "Retail & Wholesale",
        tpin: user.business?.tpin || "",
        address: user.business?.address || "",
        business_phone: user.business?.phone_number || user.phone_number || "",
        business_email: user.business?.email || user.email || "",
      });
    }
  }, [user, loading, router]);

  const handleComplete = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch("/auth/onboarding", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          business_email: form.business_email || null,
        }),
      });
      await refreshUser();
      toast({
        title: "Onboarding completed",
        description: "Your PowerCut Invoice business workspace is ready.",
        variant: "success",
      });
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Failed to save onboarding details.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-ink-muted">
        Loading onboarding workspace...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-bg py-10 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex justify-between items-center">
          <PowerCutLogo variant="dark" />
          <span className="text-xs font-semibold text-ink-muted">
            Step {step + 1} of {STEPS.length}
          </span>
        </div>

        {/* Progress stepper */}
        <div className="grid grid-cols-5 gap-2">
          {STEPS.map((label, idx) => (
            <div key={label} className="space-y-1.5">
              <div
                className={`h-2 rounded-full transition-colors ${
                  idx <= step ? "bg-brand-blue" : "bg-slate-200"
                }`}
              />
              <p
                className={`text-[11px] font-medium truncate ${
                  idx === step ? "text-navy font-semibold" : "text-ink-muted"
                }`}
              >
                {idx + 1}. {label}
              </p>
            </div>
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl text-navy">{STEPS[step]}</CardTitle>
            <CardDescription>
              Verify your setup details so USSD and web invoice requests map cleanly to your business.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-status-danger">
                {error}
              </div>
            )}

            {step === 0 && (
              <div className="space-y-4">
                <div>
                  <Label>Owner Full Name</Label>
                  <Input
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Personal Phone Number</Label>
                  <Input
                    value={form.phone_number}
                    onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
                  />
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <Label>Registered Business Name</Label>
                  <Input
                    value={form.business_name}
                    onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Business Category / Type</Label>
                  <Input
                    value={form.business_type}
                    onChange={(e) => setForm({ ...form, business_type: e.target.value })}
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex gap-2">
                  <ShieldAlert className="h-4 w-4 text-brand-orange shrink-0 mt-0.5" />
                  <span>
                    Prototype tax metadata only. TPIN values are not verified against live ZRA
                    records.
                  </span>
                </div>
                <div>
                  <Label>Sample Taxpayer Identification Number (TPIN)</Label>
                  <Input
                    value={form.tpin}
                    onChange={(e) => setForm({ ...form, tpin: e.target.value })}
                  />
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div>
                  <Label>Business USSD Phone Number</Label>
                  <Input
                    value={form.business_phone}
                    onChange={(e) => setForm({ ...form, business_phone: e.target.value })}
                  />
                  <p className="text-[11px] text-ink-muted mt-1">
                    This is the phone number you will enter when creating invoices via the USSD
                    simulator.
                  </p>
                </div>
                <div>
                  <Label>Business Address</Label>
                  <Input
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Business Contact Email</Label>
                  <Input
                    type="email"
                    value={form.business_email}
                    onChange={(e) => setForm({ ...form, business_email: e.target.value })}
                  />
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-3 rounded-lg border border-surface-border bg-surface-bg p-4 text-sm">
                <div className="flex items-center gap-2 font-semibold text-navy">
                  <CheckCircle2 className="h-4 w-4 text-status-success" />
                  Review Onboarding Summary
                </div>
                <dl className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs pt-2">
                  <dt className="text-ink-muted">Owner</dt>
                  <dd className="font-medium text-ink">{form.full_name}</dd>
                  <dt className="text-ink-muted">Business Name</dt>
                  <dd className="font-medium text-ink">{form.business_name}</dd>
                  <dt className="text-ink-muted">Category</dt>
                  <dd className="font-medium text-ink">{form.business_type}</dd>
                  <dt className="text-ink-muted">Sample TPIN</dt>
                  <dd className="font-medium text-ink">{form.tpin} (Unverified Prototype)</dd>
                  <dt className="text-ink-muted">USSD Phone</dt>
                  <dd className="font-medium text-ink">{form.business_phone}</dd>
                  <dt className="text-ink-muted">Address</dt>
                  <dd className="font-medium text-ink">{form.address}</dd>
                </dl>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={step === 0}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>

              {step < STEPS.length - 1 ? (
                <Button type="button" onClick={() => setStep((s) => s + 1)}>
                  Next Step
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button type="button" onClick={handleComplete} disabled={submitting}>
                  {submitting ? "Saving..." : "Finish & Open Dashboard"}
                  <CheckCircle2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
