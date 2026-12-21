"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Phone,
  ShieldAlert,
  VolumeX,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { HoldSosButton } from "@/components/HoldSosButton";
import { formatLocalAndUtc } from "@/lib/i18n";

export default function EmergencyPage() {
  const {
    language,
    t,
    emergencies,
    triggerSos,
    refreshData,
    alarmPlaying,
    silenceAlarm,
  } = useApp();

  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeEvents = emergencies.filter(
    (e) => !["cancelled", "resolved"].includes(e.event_status)
  );

  const handleCancel = async (eventId: string) => {
    const res = await fetch("/api/emergency/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event_id: eventId }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback(data.message);
      await refreshData();
    }
  };

  const handleAcknowledge = async (eventId: string) => {
    silenceAlarm();
    const res = await fetch(`/api/emergency/${eventId}/acknowledge`, {
      method: "POST",
    });
    if (res.ok) {
      await refreshData();
    }
  };

  const handleResolve = async (eventId: string) => {
    silenceAlarm();
    const res = await fetch(`/api/emergency/${eventId}/resolve`, {
      method: "POST",
    });
    if (res.ok) {
      await refreshData();
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold text-rose-700">
              <ShieldAlert className="h-6 w-6" />
              {t.emergency.title}
            </h1>
            <p className="mt-1 text-xs text-slate-600">{t.emergency.subtitle}</p>
          </div>
          {alarmPlaying && (
            <button
              type="button"
              onClick={silenceAlarm}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-700"
            >
              <VolumeX className="h-4 w-4" />
              {t.emergency.silenceAlarm}
            </button>
          )}
        </div>

        {feedback && (
          <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-bold text-teal-900">
            {feedback}
          </div>
        )}

        {/* Active Emergency Alerts */}
        {activeEvents.length > 0 && (
          <div className="space-y-4">
            {activeEvents.map((ev) => (
              <div
                key={ev.id}
                className="overflow-hidden rounded-3xl border-2 border-rose-500 bg-white shadow-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 bg-rose-600 px-5 py-3 text-white">
                  <div className="flex items-center gap-2 text-sm font-extrabold">
                    <AlertTriangle className="h-5 w-5 animate-pulse" />
                    {t.emergency.activeBannerTitle} • {ev.sender_name}
                  </div>
                  <span className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-bold uppercase">
                    {t.emergency.statusLabels[ev.event_status]}
                  </span>
                </div>

                <div className="p-5 space-y-4">
                  <div className="grid gap-3 text-xs sm:grid-cols-2">
                    <div className="rounded-2xl bg-rose-50 p-3.5">
                      <p className="font-semibold text-slate-500">Location</p>
                      <p className="mt-0.5 text-sm font-bold text-rose-900">
                        {ev.place_label || "Location unavailable"}
                      </p>
                      {ev.latitude != null && ev.longitude != null && (
                        <p className="mt-0.5 font-mono text-[11px] text-slate-600">
                          {ev.latitude.toFixed(5)}, {ev.longitude.toFixed(5)}
                        </p>
                      )}
                    </div>
                    <div className="rounded-2xl bg-slate-50 p-3.5">
                      <p className="font-semibold text-slate-500">Timestamp</p>
                      <p className="mt-0.5 font-bold text-slate-900">
                        {formatLocalAndUtc(ev.created_at, language)}
                      </p>
                      {ev.message && (
                        <p className="mt-1 text-slate-700">“{ev.message}”</p>
                      )}
                    </div>
                  </div>

                  {/* Delivery status per recipient */}
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      {t.emergency.recipients}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {ev.recipients.length === 0 ? (
                        <span className="text-xs text-rose-700">
                          No active emergency recipients connected.
                        </span>
                      ) : (
                        ev.recipients.map((r) => (
                          <span
                            key={r.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700"
                          >
                            {r.recipient_name}
                            <span className="rounded-full bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-teal-800">
                              {r.delivery_status}
                            </span>
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <Link
                      href={`/map?focus=${ev.sender_id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      <MapPin className="h-4 w-4" />
                      {t.emergency.viewLocation}
                    </Link>

                    {!ev.is_sender && ev.sender_phone && (
                      <a
                        href={`tel:${ev.sender_phone}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-900 hover:bg-slate-50"
                      >
                        <Phone className="h-4 w-4 text-teal-700" />
                        {t.emergency.callNow}
                      </a>
                    )}

                    {!ev.is_sender && ev.event_status !== "acknowledged" && (
                      <button
                        type="button"
                        onClick={() => handleAcknowledge(ev.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-700"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {t.emergency.acknowledge}
                      </button>
                    )}

                    {ev.is_sender && (
                      <button
                        type="button"
                        onClick={() => handleCancel(ev.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                      >
                        <XCircle className="h-4 w-4" />
                        {t.emergency.cancelSos}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleResolve(ev.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {t.emergency.resolve}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* SOS Trigger Pad */}
        <div className="rounded-3xl border border-rose-200 bg-white p-7 shadow-xs">
          <div className="mx-auto flex max-w-md flex-col items-center gap-5">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.emergency.optionalNote}
              className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
            />

            <HoldSosButton
              onTriggered={async () => {
                const ev = await triggerSos(note);
                if (ev) {
                  setNote("");
                  setFeedback(t.dashboard.sosTriggered);
                }
              }}
            />

            <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center text-[11px] text-slate-600">
              {t.emergency.deviceNote}
            </p>
          </div>
        </div>

        {/* Audit History */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-3">
          <h2 className="text-base font-extrabold text-slate-900">{t.emergency.historyTitle}</h2>
          {emergencies.length === 0 ? (
            <p className="text-xs text-slate-500">{t.dashboard.noAlerts}</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {emergencies.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-col gap-2 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {ev.sender_name} • {ev.place_label || "GPS"}
                    </p>
                    <p className="text-slate-500">
                      {formatLocalAndUtc(ev.created_at, language)}
                      {ev.message ? ` — “${ev.message}”` : ""}
                    </p>
                  </div>
                  <span
                    className={`self-start rounded-full px-3 py-1 text-[11px] font-bold sm:self-center ${
                      ev.event_status === "resolved"
                        ? "bg-emerald-50 text-emerald-800"
                        : ev.event_status === "cancelled"
                          ? "bg-slate-100 text-slate-600"
                          : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {t.emergency.statusLabels[ev.event_status]}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
