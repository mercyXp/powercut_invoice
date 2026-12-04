"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Lock, Mail, ArrowRight, Sparkles } from "lucide-react";
import { PowerCutLogo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import { ApiError } from "@/lib/api";

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
  rememberMe: z.boolean().optional(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", rememberMe: true },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const user = await login(values.email, values.password);
      if (user.role === "SYSTEM_ADMIN") {
        router.push("/admin");
      } else if (!user.onboarding_completed) {
        router.push("/onboarding");
      } else {
        router.push("/dashboard");
      }
    } catch (err) {
      setServerError(
        err instanceof ApiError ? err.detail : "Unable to sign in. Please check your credentials."
      );
    }
  };

  const fillDemo = (email: string, password: string) => {
    setValue("email", email, { shouldValidate: true });
    setValue("password", password, { shouldValidate: true });
  };

  return (
    <div className="min-h-screen bg-surface-bg flex flex-col justify-center py-10 px-4">
      <div className="max-w-md w-full mx-auto space-y-6">
        <div className="flex justify-center">
          <Link href="/">
            <PowerCutLogo variant="dark" size="lg" />
          </Link>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl text-navy">Sign in to PowerCut Invoice</CardTitle>
            <CardDescription>
              Access your business continuity invoicing portal or administration console.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {serverError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-status-danger font-medium">
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <Label htmlFor="email">Email Address</Label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-ink-muted absolute left-3 top-3" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="owner@powercut.demo"
                    className="pl-9"
                    {...register("email")}
                  />
                </div>
                {errors.email && (
                  <p className="text-xs text-status-danger mt-1">{errors.email.message}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <Label htmlFor="password" className="mb-0">
                    Password
                  </Label>
                  <Link
                    href="/forgot-password"
                    className="text-xs text-brand-blue hover:underline font-medium"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="h-4 w-4 text-ink-muted absolute left-3 top-3" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    className="pl-9 pr-10"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-2.5 text-ink-muted hover:text-ink"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-status-danger mt-1">{errors.password.message}</p>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs text-ink-muted cursor-pointer">
                <input
                  type="checkbox"
                  className="rounded border-surface-border text-brand-blue"
                  {...register("rememberMe")}
                />
                Remember me on this browser
              </label>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Signing in..." : "Sign In"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            {/* Demo quick-fill helper */}
            <div className="pt-3 border-t border-surface-border">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-2">
                <Sparkles className="h-3.5 w-3.5 text-brand-orange" />
                Seeded Prototype Demo Accounts
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo("owner@powercut.demo", "PowerCutDemo!2026")}
                  className="rounded-lg border border-surface-border bg-surface-bg px-2 py-1.5 text-[11px] font-medium text-navy hover:bg-slate-100"
                >
                  Business Owner
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo("operator@powercut.demo", "PowerCutDemo!2026")}
                  className="rounded-lg border border-surface-border bg-surface-bg px-2 py-1.5 text-[11px] font-medium text-navy hover:bg-slate-100"
                >
                  Operator
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo("admin@powercut.demo", "PowerCutAdmin!2026")}
                  className="rounded-lg border border-orange-200 bg-orange-50 px-2 py-1.5 text-[11px] font-medium text-orange-800 hover:bg-orange-100"
                >
                  System Admin
                </button>
              </div>
              <p className="text-[11px] text-ink-muted mt-2">
                Demo credentials only. Change all credentials before any real deployment.
              </p>
            </div>

            <div className="text-center text-xs text-ink-muted pt-2">
              Need a business account?{" "}
              <Link href="/register" className="text-brand-blue font-semibold hover:underline">
                Register your business
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
