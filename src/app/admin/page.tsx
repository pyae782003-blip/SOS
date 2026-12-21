"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, DollarSign, Lock, Search, Shield, ShieldAlert, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { formatLocalAndUtc } from "@/lib/i18n";

interface AdminOverview {
  metrics: {
    total_users: number;
    active_users: number;
    active_connections: number;
    active_sharing_sessions: number;
    total_emergencies: number;
    delivered_notifications: number;
    failed_notifications: number;
    total_revenue_usd: number;
  };
  recent_emergencies: Array<{
    id: string;
    emergency_type: string;
    event_status: string;
    created_at: string;
    recipient_count: number;
    acknowledged_count: number;
  }>;
  audit_logs: Array<{
    id: string;
    action_type: string;
    target_id: string | null;
    timestamp: string;
    actor_email: string | null;
  }>;
  privacy_notice: string;
}

interface AdminUserRow {
  id: string;
  full_name: string;
  email: string;
  preferred_language: string;
  role: string;
  account_status: string;
  plan_id: string;
  created_at: string;
}

export default function AdminPage() {
  const { language, t } = useApp();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [search, setSearch] = useState("");

  const loadAll = useCallback(async (query = "") => {
    const [ovRes, uRes] = await Promise.all([
      fetch("/api/admin/overview"),
      fetch(`/api/admin/users?q=${encodeURIComponent(query)}`),
    ]);
    if (ovRes.ok) setOverview(await ovRes.json());
    if (uRes.ok) {
      const data = await uRes.json();
      setUsers(data.users || []);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleUserStatus = async (userId: string, status: "active" | "suspended") => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: userId, account_status: status }),
    });
    if (res.ok) {
      await loadAll(search);
    }
  };

  const kpis = overview
    ? [
        { label: t.admin.totalUsers, value: overview.metrics.total_users, icon: Users },
        { label: t.admin.activeConnections, value: overview.metrics.active_connections, icon: Activity },
        { label: t.admin.liveSharers, value: overview.metrics.active_sharing_sessions, icon: Shield },
        { label: t.admin.totalSos, value: overview.metrics.total_emergencies, icon: ShieldAlert },
        { label: t.admin.notifDelivered, value: overview.metrics.delivered_notifications, icon: Activity },
        {
          label: t.admin.revenue,
          value: `$${overview.metrics.total_revenue_usd.toFixed(2)}`,
          icon: DollarSign,
        },
      ]
    : [];

  return (
    <AppShell requireAdmin>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t.admin.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{t.admin.subtitle}</p>
        </div>

        {overview?.privacy_notice && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-teal-200 bg-teal-50/70 p-4 text-xs font-semibold text-teal-900">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <span>{overview.privacy_notice}</span>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <div
                key={k.label}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-500">{k.label}</p>
                  <p className="mt-1 text-2xl font-extrabold text-slate-900">{k.value}</p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            );
          })}
        </div>

        {/* User Management */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-extrabold text-slate-900">{t.admin.usersTitle}</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadAll(search);
              }}
              className="flex gap-2"
            >
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.admin.searchPlaceholder}
                  className="rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white"
              >
                Search
              </button>
            </form>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4">User</th>
                  <th className="py-2.5 pr-4">Plan</th>
                  <th className="py-2.5 pr-4">Lang</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-4">
                      <p className="font-bold text-slate-900">{u.full_name}</p>
                      <p className="text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-3 pr-4 uppercase font-semibold text-teal-700">{u.plan_id}</td>
                    <td className="py-3 pr-4 uppercase text-slate-600">{u.preferred_language}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          u.account_status === "active"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {u.account_status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      {u.role !== "admin" && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUserStatus(
                              u.id,
                              u.account_status === "active" ? "suspended" : "active"
                            )
                          }
                          className="rounded-lg border border-slate-300 px-3 py-1 font-bold text-slate-700 hover:bg-slate-50"
                        >
                          {u.account_status === "active" ? t.admin.suspend : t.admin.restore}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* SOS Telemetry & Audit Logs */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-3">
            <h2 className="text-base font-extrabold text-slate-900">{t.admin.sosMonitorTitle}</h2>
            {overview?.recent_emergencies.length === 0 ? (
              <p className="text-xs text-slate-500">No SOS events recorded yet.</p>
            ) : (
              overview?.recent_emergencies.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs"
                >
                  <div>
                    <p className="font-mono font-bold text-slate-800">{ev.id.slice(0, 8)}…</p>
                    <p className="text-slate-500">
                      Recipients: {ev.recipient_count} • Ack: {ev.acknowledged_count}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 font-bold uppercase text-rose-800">
                      {ev.event_status}
                    </span>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {formatLocalAndUtc(ev.created_at, language)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-3">
            <h2 className="text-base font-extrabold text-slate-900">{t.admin.auditTitle}</h2>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
              {overview?.audit_logs.map((log) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-mono font-bold text-slate-800">{log.action_type}</p>
                    <p className="text-[11px] text-slate-500">{log.actor_email || "system"}</p>
                  </div>
                  <span className="text-[10px] text-slate-400">
                    {formatLocalAndUtc(log.timestamp, language)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
