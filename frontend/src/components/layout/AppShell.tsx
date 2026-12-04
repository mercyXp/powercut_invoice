"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  FilePlus2,
  Smartphone,
  FileText,
  Users,
  MessageSquare,
  BarChart3,
  Settings,
  Building2,
  RefreshCw,
  ScrollText,
  Activity,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Bell,
  LogOut,
  User as UserIcon,
  ShieldCheck,
  AlertTriangle,
  Moon,
  Sun,
} from "lucide-react";
import { PowerCutLogo } from "@/components/brand/Logo";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/components/providers";
import { apiFetch } from "@/lib/api";
import { cn, formatDateTime } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const BUSINESS_NAV: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Create Invoice", href: "/dashboard/create-invoice", icon: FilePlus2 },
  { label: "USSD Simulator", href: "/dashboard/ussd-simulator", icon: Smartphone },
  { label: "Invoices", href: "/dashboard/invoices", icon: FileText },
  { label: "Buyers", href: "/dashboard/buyers", icon: Users },
  { label: "SMS Notifications", href: "/dashboard/sms", icon: MessageSquare },
  { label: "Reports", href: "/dashboard/reports", icon: BarChart3 },
  { label: "Business Settings", href: "/dashboard/settings", icon: Settings },
];

const ADMIN_NAV: NavItem[] = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard },
  { label: "Businesses", href: "/admin/businesses", icon: Building2 },
  { label: "Users", href: "/admin/users", icon: Users },
  { label: "All Invoices", href: "/admin/invoices", icon: FileText },
  { label: "Sync Queue", href: "/admin/sync-queue", icon: RefreshCw },
  { label: "SMS Logs", href: "/admin/sms-logs", icon: MessageSquare },
  { label: "Audit Logs", href: "/admin/audit-logs", icon: ScrollText },
  { label: "System Monitoring", href: "/admin/monitoring", icon: Activity },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

export function AppShell({
  mode = "business",
  children,
}: {
  mode?: "business" | "admin";
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const navItems = mode === "admin" ? ADMIN_NAV : BUSINESS_NAV;

  const { data: recentSms } = useQuery({
    queryKey: ["header-sms-preview", user?.id],
    queryFn: () =>
      apiFetch<{ items: Array<{ id: string; recipient_name: string; message: string; status: string; created_at: string }> }>(
        "/sms?page=1&page_size=5"
      ),
    enabled: !!user,
    refetchInterval: 20000,
  });

  const { data: sysStatus } = useQuery({
    queryKey: ["system-status-banner", user?.id],
    queryFn: () =>
      apiFetch<{
        zra_simulator_available: boolean;
        simulation_mode: string;
        zra_simulator_status: string;
      }>("/system/status"),
    enabled: !!user,
    refetchInterval: 15000,
  });

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  const breadcrumbs = pathname
    .split("/")
    .filter(Boolean)
    .map((seg, i, arr) => ({
      label: seg.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      href: "/" + arr.slice(0, i + 1).join("/"),
    }));

  const SidebarContent = (
    <div className="flex h-full flex-col bg-[#0B0B0D] text-white border-r border-zinc-800">
      <div className="flex h-16 items-center justify-between px-4 border-b border-zinc-800">
        {!collapsed ? (
          <Link href={mode === "admin" ? "/admin" : "/dashboard"}>
            <PowerCutLogo variant="light" showBadge={false} />
          </Link>
        ) : (
          <Link
            href={mode === "admin" ? "/admin" : "/dashboard"}
            className="mx-auto flex items-center justify-center"
            title="PowerCut Invoice"
          >
            <img src="/logo.png" alt="PowerCut Invoice" className="h-8 w-8 object-contain" />
          </Link>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-800 hover:text-white"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {!collapsed && (
        <div className="px-4 py-3 border-b border-zinc-800/80">
          <div className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
            {mode === "admin" ? "System Administration" : "Business Workspace"}
          </div>
          <div className="text-sm font-semibold text-white truncate mt-0.5">
            {mode === "admin"
              ? "PowerCut Central Control"
              : user?.business?.business_name || "My Business"}
          </div>
          {mode === "business" && user?.business?.tpin && (
            <div className="text-[11px] text-zinc-400 mt-0.5">
              Demo TPIN: {user.business.tpin}
            </div>
          )}
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/dashboard" || item.href === "/admin"
              ? pathname === item.href
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-[#FF7900] text-white shadow-sm"
                  : "text-zinc-300 hover:bg-[#141418] hover:text-white"
              )}
              title={collapsed ? item.label : undefined}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {!collapsed && user?.role === "SYSTEM_ADMIN" && (
        <div className="p-3 border-t border-zinc-800">
          <Link
            href={mode === "admin" ? "/dashboard" : "/admin"}
            className="flex items-center justify-center gap-2 rounded-lg bg-[#141418] border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
          >
            <ShieldCheck className="h-4 w-4 text-[#FF7900]" />
            {mode === "admin" ? "Switch to Business View" : "Open Admin Console"}
          </Link>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F4F5] dark:bg-[#0B0B0D]">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 transition-all duration-200 no-print",
          collapsed ? "w-[72px]" : "w-64"
        )}
      >
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-64 max-w-[80vw] h-full z-10">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 text-zinc-300 hover:text-white z-20"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 h-16 bg-white dark:bg-[#141418] border-b border-surface-border dark:border-zinc-800 px-4 lg:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-[#71717A] hover:bg-[#F4F4F5] dark:hover:bg-zinc-800"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav className="hidden sm:flex items-center gap-1.5 text-xs text-[#71717A] dark:text-zinc-400 truncate">
              {breadcrumbs.map((bc, idx) => (
                <React.Fragment key={bc.href}>
                  {idx > 0 && <span>/</span>}
                  <Link
                    href={bc.href}
                    className={cn(
                      "hover:text-[#0B0B0D] dark:hover:text-white truncate",
                      idx === breadcrumbs.length - 1 && "font-semibold text-[#0B0B0D] dark:text-white"
                    )}
                  >
                    {bc.label}
                  </Link>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {sysStatus && (
              <div
                className={cn(
                  "hidden md:flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
                  sysStatus.zra_simulator_available
                    ? "bg-green-50 text-[#16A34A] border-green-200 dark:bg-green-950/40 dark:border-green-800"
                    : "bg-orange-50 text-[#FF7900] border-orange-200 dark:bg-orange-950/40 dark:border-orange-800"
                )}
              >
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    sysStatus.zra_simulator_available ? "bg-[#16A34A]" : "bg-[#FF7900]"
                  )}
                />
                {sysStatus.zra_simulator_available
                  ? "ZRA Simulator: Available"
                  : "ZRA Simulator: Offline (Queue Active)"}
              </div>
            )}

            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-surface-border dark:border-zinc-700 bg-white dark:bg-[#0B0B0D] text-[#71717A] dark:text-zinc-300 hover:text-[#0B0B0D] dark:hover:text-white"
              aria-label="Toggle dark mode"
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <Sun className="h-4 w-4 text-[#FF7900]" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-surface-border dark:border-zinc-700 bg-white dark:bg-[#0B0B0D] text-[#71717A] dark:text-zinc-300 hover:text-[#0B0B0D] dark:hover:text-white"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {(recentSms?.items?.length || 0) > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#FF7900]" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-surface-border dark:border-zinc-800 bg-white dark:bg-[#141418] shadow-lg p-3 z-40">
                  <div className="flex items-center justify-between pb-2 border-b border-surface-border dark:border-zinc-800">
                    <span className="text-xs font-semibold text-[#0B0B0D] dark:text-white">
                      Recent Simulated SMS Events
                    </span>
                    <Link
                      href={mode === "admin" ? "/admin/sms-logs" : "/dashboard/sms"}
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-[#2563EB] hover:underline"
                    >
                      View all
                    </Link>
                  </div>
                  <div className="divide-y divide-surface-border dark:divide-zinc-800 max-h-64 overflow-y-auto">
                    {(recentSms?.items || []).length === 0 ? (
                      <p className="py-4 text-center text-xs text-[#71717A]">
                        No recent notifications.
                      </p>
                    ) : (
                      recentSms?.items.map((n) => (
                        <div key={n.id} className="py-2.5 text-xs">
                          <div className="flex justify-between font-medium text-[#0B0B0D] dark:text-white">
                            <span className="truncate">{n.recipient_name}</span>
                            <span className="text-[10px] text-[#71717A] shrink-0 ml-2">
                              {n.status}
                            </span>
                          </div>
                          <p className="text-[#71717A] dark:text-zinc-400 line-clamp-2 mt-0.5">{n.message}</p>
                          <p className="text-[10px] text-zinc-400 mt-1">
                            {formatDateTime(n.created_at)}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg border border-surface-border dark:border-zinc-700 bg-white dark:bg-[#0B0B0D] px-2.5 py-1.5 text-left hover:bg-[#F4F4F5] dark:hover:bg-zinc-800"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0B0B0D] dark:bg-[#FF7900] text-white text-xs font-semibold">
                  {user?.full_name?.slice(0, 1).toUpperCase() || "U"}
                </div>
                <div className="hidden sm:block leading-tight">
                  <div className="text-xs font-semibold text-[#0B0B0D] dark:text-white max-w-[130px] truncate">
                    {user?.full_name || "Account"}
                  </div>
                  <div className="text-[10px] text-[#71717A] dark:text-zinc-400">
                    {user?.role?.replace(/_/g, " ")}
                  </div>
                </div>
              </button>
              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-surface-border dark:border-zinc-800 bg-white dark:bg-[#141418] shadow-lg p-1.5 z-40">
                  <div className="px-2.5 py-2 border-b border-surface-border dark:border-zinc-800">
                    <p className="text-xs font-semibold text-[#0B0B0D] dark:text-white truncate">{user?.full_name}</p>
                    <p className="text-[11px] text-[#71717A] truncate">{user?.email}</p>
                  </div>
                  <Link
                    href="/dashboard/profile"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#0B0B0D] dark:text-zinc-200 hover:bg-[#F4F4F5] dark:hover:bg-zinc-800 mt-1"
                  >
                    <UserIcon className="h-3.5 w-3.5" />
                    Profile Settings
                  </Link>
                  {user?.role === "SYSTEM_ADMIN" && (
                    <Link
                      href={mode === "admin" ? "/dashboard" : "/admin"}
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#0B0B0D] dark:text-zinc-200 hover:bg-[#F4F4F5] dark:hover:bg-zinc-800"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-[#FF7900]" />
                      {mode === "admin" ? "Business Dashboard" : "Admin Dashboard"}
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30 mt-0.5"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Prototype disclaimer bar */}
        <div className="bg-amber-50/90 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-900/50 px-4 lg:px-6 py-1.5 text-[11px] text-amber-900 dark:text-amber-200 flex items-center gap-2 no-print">
          <AlertTriangle className="h-3.5 w-3.5 text-[#FF7900] shrink-0" />
          <span>
            <strong>Prototype Environment:</strong> Provisional references (PCI-YYYY-NNNNNN) are
            internal continuity tracking IDs, not official ZRA tax invoice numbers. USSD, SMS, and
            ZRA sync are local simulations.
          </span>
        </div>

        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
