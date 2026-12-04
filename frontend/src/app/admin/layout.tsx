"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.replace("/login");
      } else if (user.role !== "SYSTEM_ADMIN") {
        router.replace("/dashboard");
      }
    }
  }, [user, loading, router]);

  if (loading || !user || user.role !== "SYSTEM_ADMIN") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-bg text-sm text-ink-muted">
        Verifying administrator access...
      </div>
    );
  }

  return <AppShell mode="admin">{children}</AppShell>;
}
