"use client";

import { useState } from "react";
import { Bell, CheckCheck, Volume2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { emergencyAlarm, requestBrowserNotificationPermission } from "@/lib/alarm";
import { formatLocalAndUtc } from "@/lib/i18n";

export default function NotificationsPage() {
  const { user, language, t, notifications, refreshData, refreshAuth } = useApp();
  const [testingSound, setTestingSound] = useState(false);

  const handleMarkAllRead = async () => {
    await fetch("/api/notifications/acknowledge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ acknowledge_all: true }),
    });
    await refreshData();
  };

  const handleAcknowledgeOne = async (id: string) => {
    await fetch("/api/notifications/acknowledge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notification_id: id }),
    });
    await refreshData();
  };

  const updatePref = async (patch: {
    alarm_sound_enabled?: boolean;
    push_notifications_enabled?: boolean;
  }) => {
    await fetch("/api/notifications/preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    await refreshAuth();
  };

  const testAlarm = () => {
    setTestingSound(true);
    emergencyAlarm.start(2100);
    setTimeout(() => setTestingSound(false), 2200);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">{t.notifications.title}</h1>
            <p className="mt-1 text-xs text-slate-500">{t.notifications.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
          >
            <CheckCheck className="h-4 w-4 text-teal-700" />
            {t.notifications.markAllRead}
          </button>
        </div>

        {/* Alert Preferences */}
        <div className="grid gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-3">
          <label className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 p-3.5 text-xs font-bold text-slate-800">
            <span>{t.notifications.soundPref}</span>
            <input
              type="checkbox"
              checked={user?.alarm_sound_enabled ?? true}
              onChange={(e) => updatePref({ alarm_sound_enabled: e.target.checked })}
              className="h-4 w-4 rounded text-teal-700"
            />
          </label>

          <label className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 p-3.5 text-xs font-bold text-slate-800">
            <span>{t.notifications.browserPush}</span>
            <input
              type="checkbox"
              checked={user?.push_notifications_enabled ?? true}
              onChange={async (e) => {
                if (e.target.checked) {
                  await requestBrowserNotificationPermission();
                }
                await updatePref({ push_notifications_enabled: e.target.checked });
              }}
              className="h-4 w-4 rounded text-teal-700"
            />
          </label>

          <button
            type="button"
            disabled={testingSound}
            onClick={testAlarm}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-60"
          >
            <Volume2 className="h-4 w-4" />
            {testingSound ? "Playing..." : t.notifications.testAlarm}
          </button>
        </div>

        {/* Notifications List */}
        <div className="rounded-3xl border border-slate-200 bg-white shadow-xs divide-y divide-slate-100 overflow-hidden">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 p-10 text-slate-400">
              <Bell className="h-8 w-8" />
              <p className="text-sm">{t.notifications.empty}</p>
            </div>
          ) : (
            notifications.map((n) => {
              const isSos = n.notification_type === "emergency_sos";
              const title = language === "my" ? n.title_my : n.title_en;
              const body = language === "my" ? n.body_my : n.body_en;
              const unread = !n.acknowledged_at;

              return (
                <div
                  key={n.id}
                  onClick={() => unread && handleAcknowledgeOne(n.id)}
                  className={`flex cursor-pointer flex-col gap-1.5 p-5 transition sm:flex-row sm:items-start sm:justify-between ${
                    isSos
                      ? "bg-rose-50/60 hover:bg-rose-50"
                      : unread
                        ? "bg-teal-50/35 hover:bg-teal-50/60"
                        : "hover:bg-slate-50"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-sm font-extrabold ${
                          isSos ? "text-rose-700" : "text-slate-900"
                        }`}
                      >
                        {title}
                      </span>
                      {unread && (
                        <span className="rounded-full bg-teal-700 px-2 py-0.5 text-[10px] font-bold text-white">
                          {t.notifications.unread}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600">{body}</p>
                    <p className="text-[11px] text-slate-400">
                      {formatLocalAndUtc(n.sent_at, language)} • {n.delivery_channel}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </AppShell>
  );
}
