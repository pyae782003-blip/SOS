"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  LayoutDashboard,
  LogOut,
  MapPin,
  Radio,
  Settings,
  Shield,
  ShieldAlert,
  Users,
} from "lucide-react";
import { useApp } from "./AppProvider";
import { LanguageToggle } from "./LanguageToggle";
import { EmergencyAlarmOverlay } from "./EmergencyAlarmOverlay";
import { AboutWebsiteBar } from "./AboutWebsiteBar";

export function AppShell({
  children,
  requireAdmin = false,
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
}) {
  const { user, loading, language, t, logout, unreadCount, realtimeConnected, storageMode } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const isRemoteWithoutDb =
    storageMode === "sqlite_local" &&
    typeof window !== "undefined" &&
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1";

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/auth/login");
    } else if (!loading && requireAdmin && user && user.role !== "admin") {
      router.replace("/dashboard");
    }
  }, [loading, user, requireAdmin, router]);

  if (loading || !user || (requireAdmin && user.role !== "admin")) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
          <p className="text-sm font-medium text-slate-500">Loading NEARLY...</p>
        </div>
      </div>
    );
  }

  const navItems: Array<{
    href: string;
    label: string;
    icon: typeof LayoutDashboard;
    danger?: boolean;
    badge?: number;
  }> = [
    { href: "/dashboard", label: t.nav.dashboard, icon: LayoutDashboard },
    { href: "/map", label: t.nav.map, icon: MapPin },
    { href: "/connections", label: t.nav.connections, icon: Users },
    { href: "/emergency", label: t.nav.emergency, icon: ShieldAlert, danger: true },
    { href: "/notifications", label: t.nav.notifications, icon: Bell, badge: unreadCount },
    { href: "/settings", label: t.nav.settings, icon: Settings },
  ];

  if (user.role === "admin") {
    navItems.push({ href: "/admin", label: t.nav.admin, icon: Shield });
  }

  const mobileItems = navItems.slice(0, 5);

  return (
    <div className={`min-h-screen bg-slate-50 ${language === "my" ? "lang-my" : ""}`}>
      <EmergencyAlarmOverlay />

      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-slate-900 text-white shadow-sm">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-extrabold tracking-tight text-slate-900">
                NEARLY
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-teal-700">
                Global Safety
              </span>
            </div>
          </Link>
          <span
            title={realtimeConnected ? "Realtime Stream Online" : "Reconnecting..."}
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
              realtimeConnected
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700"
            }`}
          >
            <Radio className="h-3 w-3" />
            {realtimeConnected ? "LIVE" : "..."}
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? item.danger
                      ? "bg-rose-600 text-white shadow-xs"
                      : "bg-teal-700 text-white shadow-xs"
                    : item.danger
                      ? "text-rose-700 hover:bg-rose-50"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge && item.badge > 0 ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      active ? "bg-white/25 text-white" : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <LanguageToggle compact />
            <button
              type="button"
              onClick={async () => {
                await logout();
                router.push("/");
              }}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t.nav.logout}
            </button>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 border border-slate-100">
            <p className="truncate text-xs font-bold text-slate-900">{user.full_name}</p>
            <p className="truncate text-[11px] text-slate-500">{user.email}</p>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-sm lg:hidden">
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-teal-600 to-slate-900 text-white">
            <MapPin className="h-4 w-4" />
          </div>
          <span className="font-extrabold tracking-tight text-slate-900">NEARLY</span>
        </Link>
        <div className="flex items-center gap-2">
          <LanguageToggle compact />
          <Link
            href="/settings"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
            aria-label={t.nav.settings}
          >
            <Settings className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.push("/auth/login");
            }}
            className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
            aria-label={t.nav.logout}
            title={t.nav.logout}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="pb-24 lg:pb-10 lg:pl-64">
        <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6 lg:px-8">
          {isRemoteWithoutDb && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">
              {language === "my"
                ? "⚠️ Vercel တွင် Cloud Database (Neon Postgres) မချိတ်ရသေးပါ — Vercel Project → Storage → Create Database → Neon (Free) ချိတ်ပြီး Redeploy လုပ်မှ အကောင့်အသစ်နှင့် ဖုန်း ၂ လုံးကြား QR ချိတ်ဆက်မှု အမြဲအလုပ်လုပ်ပါမည်။"
                : "⚠️ Cloud Postgres database is not connected on Vercel yet. Open Vercel Project → Storage → Create Database → Neon (Free) and Redeploy so new accounts, QR pairing, and cross-device SOS persist permanently."}
            </div>
          )}
          <AboutWebsiteBar />
          {children}
        </div>
      </main>

      {/* Mobile Bottom Nav (SRS Section 23.3: Home, Map, Connections, Emergency, Notifications/Settings) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white px-2 py-1.5 lg:hidden">
        {mobileItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1.5 text-[10px] font-semibold ${
                active
                  ? item.danger
                    ? "text-rose-600"
                    : "text-teal-700"
                  : "text-slate-500"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="max-w-[64px] truncate">{item.label}</span>
              {item.badge && item.badge > 0 ? (
                <span className="absolute right-1 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white">
                  {item.badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
