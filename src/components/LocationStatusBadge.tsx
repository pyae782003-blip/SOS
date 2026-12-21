"use client";

import { useApp } from "./AppProvider";
import type { LocationStatus } from "@/lib/types";

const STATUS_STYLES: Record<LocationStatus, { dot: string; badge: string }> = {
  live: {
    dot: "bg-emerald-500 animate-pulse",
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  last_known: {
    dot: "bg-amber-500",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
  },
  sharing_paused: {
    dot: "bg-slate-400",
    badge: "bg-slate-100 text-slate-700 border-slate-200",
  },
  permission_denied: {
    dot: "bg-rose-500",
    badge: "bg-rose-50 text-rose-800 border-rose-200",
  },
  gps_disabled: {
    dot: "bg-orange-500",
    badge: "bg-orange-50 text-orange-800 border-orange-200",
  },
  internet_disconnected: {
    dot: "bg-slate-500",
    badge: "bg-slate-100 text-slate-700 border-slate-300",
  },
  unavailable: {
    dot: "bg-slate-400",
    badge: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

export function LocationStatusBadge({ status }: { status: LocationStatus }) {
  const { t } = useApp();
  const style = STATUS_STYLES[status] || STATUS_STYLES.unavailable;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.badge}`}
    >
      <span className={`h-2 w-2 rounded-full ${style.dot}`} />
      {t.locationStatus[status]}
    </span>
  );
}
