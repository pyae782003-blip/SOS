"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Compass,
  MapPin,
  PauseCircle,
  PlayCircle,
  Radio,
  ShieldAlert,
  UserPlus,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { HoldSosButton } from "@/components/HoldSosButton";
import { LocationStatusBadge } from "@/components/LocationStatusBadge";
import { formatLocalAndUtc } from "@/lib/i18n";
import {
  getNotificationPermissionStatus,
  requestBrowserNotificationPermission,
} from "@/lib/alarm";

export default function DashboardPage() {
  const {
    user,
    language,
    t,
    connections,
    emergencies,
    myLocation,
    realtimeConnected,
    gpsTracking,
    refreshAuth,
    refreshData,
    sendLocationPing,
    triggerSos,
  } = useApp();

  const [togglingShare, setTogglingShare] = useState(false);
  const [sosFeedback, setSosFeedback] = useState<string | null>(null);
  const [notifPerm, setNotifPerm] = useState<string>("default");

  useEffect(() => {
    setNotifPerm(getNotificationPermissionStatus());
    const win = window as unknown as {
      __nearlyNativePermUpdated?: (status: string) => void;
    };
    win.__nearlyNativePermUpdated = (status: string) => {
      setNotifPerm(status);
    };
    return () => {
      delete win.__nearlyNativePermUpdated;
    };
  }, []);

  const activeConnections = connections.filter((c) => c.connection_status === "active");
  const pendingCount = connections.filter((c) => c.connection_status === "pending").length;

  const toggleLocationSharing = async () => {
    if (!user) return;
    setTogglingShare(true);
    const endpoint = user.is_sharing_location
      ? "/api/location/pause-sharing"
      : "/api/location/start-sharing";
    await fetch(endpoint, { method: "POST" }).catch(() => {});
    await refreshAuth();
    await refreshData();
    setTogglingShare(false);
  };

  const handleEnableBrowserNotif = async () => {
    const res = await requestBrowserNotificationPermission();
    setNotifPerm(res);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Top Greeting & Sharing Control */}
        <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
              {t.dashboard.welcome}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
              {user?.full_name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                  user?.is_sharing_location
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-slate-100 text-slate-600 border border-slate-200"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    user?.is_sharing_location ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
                  }`}
                />
                {user?.is_sharing_location ? t.dashboard.sharingOn : t.dashboard.sharingOff}
              </span>
              {myLocation && (
                <span className="text-xs text-slate-500">
                  {myLocation.place_label} • {formatLocalAndUtc(myLocation.recorded_at, language)}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={togglingShare}
              onClick={toggleLocationSharing}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                user?.is_sharing_location
                  ? "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                  : "bg-teal-700 text-white hover:bg-teal-800"
              }`}
            >
              {user?.is_sharing_location ? (
                <>
                  <PauseCircle className="h-4 w-4" />
                  {t.dashboard.pauseSharing}
                </>
              ) : (
                <>
                  <PlayCircle className="h-4 w-4" />
                  {t.dashboard.resumeSharing}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => sendLocationPing()}
              className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-bold text-teal-800 hover:bg-teal-100"
            >
              <Compass className="h-4 w-4" />
              {t.dashboard.updateGps}
            </button>
          </div>
        </div>

        {/* Main 2-Column Safety Grid */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Hold-to-Trigger SOS Card */}
          <div className="flex flex-col items-center justify-between rounded-3xl border border-rose-200 bg-gradient-to-b from-white to-rose-50/50 p-6 shadow-xs lg:col-span-5">
            <div className="w-full flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-700">
                <ShieldAlert className="h-4 w-4" />
                {t.nav.emergency}
              </span>
              <Link
                href="/emergency"
                className="text-xs font-bold text-rose-700 hover:underline"
              >
                {t.dashboard.openEmergency} →
              </Link>
            </div>

            <div className="my-6">
              <HoldSosButton
                onTriggered={async () => {
                  const ev = await triggerSos();
                  if (ev) {
                    setSosFeedback(t.dashboard.sosTriggered);
                  }
                }}
              />
            </div>

            {sosFeedback && (
              <div className="w-full rounded-xl bg-rose-600 px-4 py-2.5 text-center text-xs font-bold text-white">
                {sosFeedback} —{" "}
                <Link href="/emergency" className="underline">
                  {t.dashboard.openEmergency}
                </Link>
              </div>
            )}
          </div>

          {/* Connected People Overview */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7 flex flex-col">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  {t.dashboard.connectedPeople}
                </h2>
                {pendingCount > 0 && (
                  <Link
                    href="/connections"
                    className="mt-0.5 inline-block text-xs font-bold text-amber-700 hover:underline"
                  >
                    {pendingCount} pending pairing request(s) →
                  </Link>
                )}
              </div>
              <Link
                href="/connections"
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                <UserPlus className="h-3.5 w-3.5" />
                {t.dashboard.pairNow}
              </Link>
            </div>

            <div className="mt-4 flex-1 space-y-3">
              {activeConnections.length === 0 ? (
                <div className="flex h-40 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                  <p className="text-sm text-slate-500">{t.dashboard.noConnections}</p>
                </div>
              ) : (
                activeConnections.map((conn) => {
                  const loc = conn.latest_location;
                  return (
                    <div
                      key={conn.id}
                      className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900">{conn.peer.full_name}</span>
                          <LocationStatusBadge status={loc?.status ?? "unavailable"} />
                        </div>
                        <p className="text-xs text-slate-600">
                          {loc?.place_label || t.locationStatus.unavailable}
                        </p>
                        {loc?.recorded_at && (
                          <p className="text-[11px] text-slate-400">
                            {formatLocalAndUtc(loc.recorded_at, language)}
                          </p>
                        )}
                      </div>

                      <Link
                        href={`/map?focus=${conn.peer.id}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-white px-3.5 py-2 text-xs font-bold text-teal-800 hover:bg-teal-50"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        {t.dashboard.viewOnMap}
                      </Link>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Device Safety Status + Recent Emergencies */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">
              {t.dashboard.permissionsTitle}
            </h2>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                <span className="flex items-center gap-2 font-semibold text-slate-700">
                  <Radio className="h-4 w-4 text-teal-600" />
                  {t.dashboard.realtimeStatus}
                </span>
                <span
                  className={`font-bold ${
                    realtimeConnected ? "text-emerald-700" : "text-amber-700"
                  }`}
                >
                  {realtimeConnected ? "Connected" : "Reconnecting"}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                <span className="flex items-center gap-2 font-semibold text-slate-700">
                  <Compass className="h-4 w-4 text-teal-600" />
                  {t.dashboard.gpsStatus}
                </span>
                <span className="font-bold text-slate-800">
                  {gpsTracking ? "Live Watch Active" : myLocation ? "Ready" : "Standby"}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                <span className="flex items-center gap-2 font-semibold text-slate-700">
                  <Bell className="h-4 w-4 text-teal-600" />
                  {t.dashboard.notifStatus}
                </span>
                {notifPerm === "granted" ? (
                  <span className="font-bold text-emerald-700">
                    {language === "my" ? "ဖွင့်ပြီး" : "Granted"}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleEnableBrowserNotif}
                    className="rounded-lg bg-teal-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-teal-800"
                  >
                    {t.dashboard.enableNotif}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900">
                {t.dashboard.recentAlerts}
              </h2>
              <Link href="/emergency" className="text-xs font-bold text-teal-700 hover:underline">
                View all →
              </Link>
            </div>
            <div className="mt-4 space-y-2.5">
              {emergencies.length === 0 ? (
                <p className="rounded-2xl bg-slate-50 p-5 text-center text-xs text-slate-500">
                  {t.dashboard.noAlerts}
                </p>
              ) : (
                emergencies.slice(0, 4).map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 p-3.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {ev.sender_name} • {ev.place_label || "GPS"}
                      </p>
                      <p className="text-slate-500">
                        {formatLocalAndUtc(ev.created_at, language)}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        ev.event_status === "resolved" || ev.event_status === "cancelled"
                          ? "bg-slate-100 text-slate-700"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {t.emergency.statusLabels[ev.event_status]}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
