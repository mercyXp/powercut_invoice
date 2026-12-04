"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, AlertTriangle } from "lucide-react";
import { PowerCutLogo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import { ApiError } from "@/lib/api";

const registerSchema = z
  .object({
    full_name: z.string().min(2, "Full name is required"),
    email: z.string().email("Valid email is required"),
    phone_number: z.string().min(7, "Valid phone number is required"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirm_password: z.string().min(8, "Please confirm your password"),
    business_name: z.string().min(2, "Business name is required"),
    business_type: z.string().min(2, "Business type is required"),
    address: z.string().min(3, "Business address is required"),
    tpin: z
      .string()
      .min(6, "TPIN must be 6-20 alphanumeric characters")
      .max(20)
      .regex(/^[A-Za-z0-9-]+$/, "TPIN may only contain letters, digits, or hyphens"),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const { register: registerAccount } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { business_type: "Retail & Wholesale" },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerAccount({
        full_name: values.full_name,
        email: values.email,
        phone_number: values.phone_number,
        password: values.password,
        business_name: values.business_name,
        business_type: values.business_type,
        address: values.address,
        tpin: values.tpin,
      });
      router.push("/onboarding");
    } catch (err) {
      setServerError(
        err instanceof ApiError ? err.detail : "Registration failed. Please check your entries."
      );
    }
  };

  return (
    <div className="min-h-screen bg-surface-bg py-10 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex justify-center">
          <Link href="/">
            <PowerCutLogo variant="dark" />
          </Link>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl text-navy">Register Business Account</CardTitle>
            <CardDescription>
              Create a PowerCut Invoice workspace for your Zambian business.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-brand-orange shrink-0 mt-0.5" />
              <span>
                <strong>Prototype Notice:</strong> TPINs entered here are stored as sample/demo
                taxpayer metadata and are <strong>not</strong> verified against live ZRA taxpayer
                registries. Do not enter sensitive real NRC or production tax secrets in demo mode.
              </span>
            </div>

            {serverError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-status-danger font-medium">
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="full_name">Full Name</Label>
                  <Input id="full_name" placeholder="Mwansa Phiri" {...register("full_name")} />
                  {errors.full_name && (
                    <p className="text-xs text-status-danger mt-1">{errors.full_name.message}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="phone_number">Phone Number (used for USSD)</Label>
                  <Input id="phone_number" placeholder="0971234567" {...register("phone_number")} />
                  {errors.phone_number && (
                    <p className="text-xs text-status-danger mt-1">{errors.phone_number.message}</p>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor="email">Email Address</Label>
                <Input id="email" type="email" placeholder="owner@shop.zm" {...register("email")} />
                {errors.email && (
                  <p className="text-xs text-status-danger mt-1">{errors.email.message}</p>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="password">Password</Label>
                  <Input id="password" type="password" placeholder="Min. 8 characters" {...register("password")} />
                  {errors.password && (
                    <p className="text-xs text-status-danger mt-1">{errors.password.message}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="confirm_password">Confirm Password</Label>
                  <Input id="confirm_password" type="password" placeholder="Repeat password" {...register("confirm_password")} />
                  {errors.confirm_password && (
                    <p className="text-xs text-status-danger mt-1">
                      {errors.confirm_password.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-surface-border">
                <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-3">
                  Business &amp; Sample Taxpayer Details
                </h4>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="business_name">Business Name</Label>
                    <Input
                      id="business_name"
                      placeholder="Kabwe General Dealers"
                      {...register("business_name")}
                    />
                    {errors.business_name && (
                      <p className="text-xs text-status-danger mt-1">
                        {errors.business_name.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="business_type">Business Type</Label>
                    <Input
                      id="business_type"
                      placeholder="Retail / Pharmacy / Hardware"
                      {...register("business_type")}
                    />
                    {errors.business_type && (
                      <p className="text-xs text-status-danger mt-1">
                        {errors.business_type.message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 mt-4">
                  <div>
                    <Label htmlFor="tpin">Sample TPIN (Prototype Only)</Label>
                    <Input id="tpin" placeholder="1009998881" {...register("tpin")} />
                    {errors.tpin && (
                      <p className="text-xs text-status-danger mt-1">{errors.tpin.message}</p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="address">Business Address</Label>
                    <Input
                      id="address"
                      placeholder="Plot 14, Cairo Road, Lusaka"
                      {...register("address")}
                    />
                    {errors.address && (
                      <p className="text-xs text-status-danger mt-1">{errors.address.message}</p>
                    )}
                  </div>
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Creating workspace..." : "Create Account & Continue Onboarding"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <div className="text-center text-xs text-ink-muted">
              Already registered?{" "}
              <Link href="/login" className="text-brand-blue font-semibold hover:underline">
                Sign in here
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
