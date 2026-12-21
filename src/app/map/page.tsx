"use client";

import { Suspense, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Compass,
  Crosshair,
  History,
  Navigation,
  Radio,
  RefreshCw,
  ZoomIn,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { LocationStatusBadge } from "@/components/LocationStatusBadge";
import { formatLocalAndUtc } from "@/lib/i18n";
import type { LocationPoint } from "@/lib/types";

const LiveMapCanvas = dynamic(() => import("@/components/LiveMapCanvas"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[460px] w-full items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-sm text-slate-500 sm:h-[560px]">
      Loading global map...
    </div>
  ),
});

function MapViewContent() {
  const {
    user,
    language,
    t,
    myLocation,
    connectedLocations,
    emergencies,
    gpsTracking,
    gpsError,
    startGpsTracking,
    stopGpsTracking,
    sendLocationPing,
    refreshData,
  } = useApp();

  const searchParams = useSearchParams();
  const initialFocus = searchParams.get("focus");
  const [focusUserId, setFocusUserId] = useState<string | null>(initialFocus);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [historyTarget, setHistoryTarget] = useState<string | null>(null);
  const [historyPoints, setHistoryPoints] = useState<LocationPoint[]>([]);
  const [simulating, setSimulating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (initialFocus) {
      setFocusUserId(initialFocus);
      setFocusTrigger((n) => n + 1);
    }
  }, [initialFocus]);

  const zoomToTarget = (targetId: string) => {
    setFocusUserId(targetId);
    setFocusTrigger((n) => n + 1);
  };

  const loadHistory = async (targetUserId: string) => {
    setHistoryTarget(targetUserId);
    const res = await fetch(`/api/location/history?user_id=${encodeURIComponent(targetUserId)}`);
    if (res.ok) {
      const data = await res.json();
      setHistoryPoints(data.history || []);
    } else {
      setHistoryPoints([]);
    }
  };

  const simulateMovement = async () => {
    setSimulating(true);
    const baseLat = myLocation?.latitude ?? 13.7563;
    const baseLng = myLocation?.longitude ?? 100.5018;
    const deltaLat = (Math.random() - 0.5) * 0.015;
    const deltaLng = (Math.random() - 0.5) * 0.015;
    await sendLocationPing({
      latitude: Number((baseLat + deltaLat).toFixed(6)),
      longitude: Number((baseLng + deltaLng).toFixed(6)),
      accuracy: Math.floor(8 + Math.random() * 14),
    });
    await refreshData();
    setSimulating(false);
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">{t.map.title}</h1>
            <p className="text-xs text-slate-500">{t.map.subtitle}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {gpsTracking ? (
              <button
                type="button"
                onClick={stopGpsTracking}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700"
              >
                <Radio className="h-3.5 w-3.5 animate-pulse" />
                {t.map.stopTracking}
              </button>
            ) : (
              <button
                type="button"
                onClick={startGpsTracking}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-800"
              >
                <Navigation className="h-3.5 w-3.5" />
                {t.map.startTracking}
              </button>
            )}

            <button
              type="button"
              disabled={simulating}
              onClick={simulateMovement}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <Compass className="h-3.5 w-3.5 text-teal-700" />
              {t.map.simulateMove}
            </button>

            <button
              type="button"
              onClick={() => {
                setFocusUserId(null);
                setFitTrigger((n) => n + 1);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <Crosshair className="h-3.5 w-3.5" />
              {t.map.centerAll}
            </button>

            <button
              type="button"
              disabled={refreshing}
              onClick={async () => {
                setRefreshing(true);
                await refreshData();
                setRefreshing(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              {language === "my" ? "အပ်ဒိတ်" : "Refresh"}
            </button>
          </div>
        </div>

        {gpsError && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {gpsError}
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <LiveMapCanvas
              myLocation={myLocation}
              myName={user?.full_name || "Me"}
              connectedLocations={connectedLocations}
              activeEmergencies={emergencies}
              focusUserId={focusUserId}
              focusTrigger={focusTrigger}
              language={language}
              fitTrigger={fitTrigger}
            />
          </div>

          {/* Connected Users Sidebar */}
          <div className="space-y-3 lg:col-span-4">
            {/* My Location Card */}
            <div
              onClick={() => myLocation && zoomToTarget("self")}
              className="cursor-pointer rounded-2xl border border-teal-200 bg-teal-50/50 p-4 space-y-1.5 transition hover:border-teal-400"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wide text-teal-800">
                  {t.map.myLocation}
                </span>
                <LocationStatusBadge
                  status={
                    user?.is_sharing_location
                      ? myLocation
                        ? "live"
                        : "unavailable"
                      : "sharing_paused"
                  }
                />
              </div>
              <p className="text-sm font-bold text-slate-900">
                {myLocation?.place_label || t.locationStatus.unavailable}
              </p>
              {myLocation && (
                <>
                  <p className="font-mono text-[11px] text-slate-600">
                    {myLocation.latitude.toFixed(5)}, {myLocation.longitude.toFixed(5)}
                    {myLocation.accuracy ? ` (±${Math.round(myLocation.accuracy)}m)` : ""}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {formatLocalAndUtc(myLocation.recorded_at, language)}
                  </p>
                </>
              )}
              <div className="flex items-center gap-3 pt-1">
                {myLocation && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      zoomToTarget("self");
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-800 hover:underline"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                    {language === "my" ? "အနီးကပ်ချဲ့ကြည့်ရန်" : "Zoom In"}
                  </button>
                )}
                {user && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      loadHistory(user.id);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:underline"
                  >
                    <History className="h-3.5 w-3.5" />
                    {t.map.historyTitle}
                  </button>
                )}
              </div>
            </div>

            {/* Connected People Cards */}
            {connectedLocations.map((peer) => (
              <div
                key={peer.user_id}
                onClick={() => zoomToTarget(peer.user_id)}
                className={`cursor-pointer rounded-2xl border p-4 transition ${
                  focusUserId === peer.user_id
                    ? "border-teal-600 bg-white ring-2 ring-teal-500/20"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-900">{peer.full_name}</h3>
                  <LocationStatusBadge status={peer.status} />
                </div>
                <p className="mt-1 text-xs font-medium text-slate-700">
                  {peer.place_label || t.locationStatus[peer.status]}
                </p>
                {peer.latitude != null && peer.longitude != null && (
                  <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                    {peer.latitude.toFixed(5)}, {peer.longitude.toFixed(5)}
                    {peer.accuracy ? ` • ${t.map.accuracy}: ±${Math.round(peer.accuracy)}m` : ""}
                  </p>
                )}
                {peer.recorded_at && (
                  <p className="mt-1 text-[11px] text-slate-400">
                    {t.map.updatedAt}: {formatLocalAndUtc(peer.recorded_at, language)}
                  </p>
                )}
                {peer.status === "last_known" && (
                  <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
                    {t.map.staleWarning}
                  </p>
                )}
                <div className="mt-2 flex items-center gap-3">
                  {peer.latitude != null && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        zoomToTarget(peer.user_id);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:underline"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                      {language === "my" ? "အနီးကပ်ချဲ့ကြည့်ရန်" : "Zoom In"}
                    </button>
                  )}
                  {peer.can_view_history && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        loadHistory(peer.user_id);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:underline"
                    >
                      <History className="h-3.5 w-3.5" />
                      {t.map.historyTitle}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Location History Panel */}
        {historyTarget && (
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900">{t.map.historyTitle}</h2>
              <button
                type="button"
                onClick={() => setHistoryTarget(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>
            {historyPoints.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">{t.map.noHistory}</p>
            ) : (
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {historyPoints.slice(0, 9).map((pt) => (
                  <div
                    key={pt.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                  >
                    <p className="font-bold text-slate-800">{pt.place_label || "GPS"}</p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {pt.latitude.toFixed(5)}, {pt.longitude.toFixed(5)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {formatLocalAndUtc(pt.recorded_at, language)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function MapPage() {
  return (
    <Suspense fallback={null}>
      <MapViewContent />
    </Suspense>
  );
}
