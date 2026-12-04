"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import { PowerCutLogo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-surface-bg flex flex-col justify-center py-10 px-4">
      <div className="max-w-md w-full mx-auto space-y-6">
        <div className="flex justify-center">
          <Link href="/">
            <PowerCutLogo variant="dark" />
          </Link>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl text-navy">Reset Password</CardTitle>
            <CardDescription>
              Prototype password recovery flow. In production, this dispatches a verified email
              reset token.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {submitted ? (
              <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-xs text-green-800 space-y-2">
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-status-success" />
                  Recovery Request Recorded (Simulated)
                </div>
                <p>
                  If an account matches <strong>{email}</strong>, an administrator or configured
                  mailer would dispatch reset instructions. For demo accounts, use the credentials
                  documented on the Sign In screen.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="reset-email">Registered Email Address</Label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-ink-muted absolute left-3 top-3" />
                    <Input
                      id="reset-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@powercut.demo"
                      className="pl-9"
                    />
                  </div>
                </div>
                <Button type="submit" className="w-full">
                  Request Password Reset
                </Button>
              </form>
            )}

            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs text-brand-blue hover:underline font-medium"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sign In
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
