"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2, MapPin, Phone, VolumeX } from "lucide-react";
import { useApp } from "./AppProvider";
import { formatLocalAndUtc } from "@/lib/i18n";

export function EmergencyAlarmOverlay() {
  const {
    incomingAlarmEvent,
    alarmPlaying,
    silenceAlarm,
    dismissAlarmOverlay,
    refreshData,
    language,
    t,
  } = useApp();

  if (!incomingAlarmEvent) return null;

  const handleAcknowledge = async () => {
    await fetch(`/api/emergency/${incomingAlarmEvent.id}/acknowledge`, {
      method: "POST",
    }).catch(() => {});
    dismissAlarmOverlay();
    await refreshData();
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-rose-950/90 p-4 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border-2 border-rose-400 bg-white shadow-2xl">
        <div className="bg-gradient-to-r from-rose-600 to-red-700 px-6 py-5 text-white">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 animate-bounce">
                <AlertTriangle className="h-7 w-7" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-rose-100">
                  NEARLY EMERGENCY SOS
                </p>
                <h2 className="text-xl font-extrabold">
                  {language === "my" ? "အရေးပေါ်သတိပေးချက်!" : "EMERGENCY ALERT!"}
                </h2>
              </div>
            </div>
            {alarmPlaying && (
              <button
                type="button"
                onClick={silenceAlarm}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/20 px-3 py-2 text-xs font-semibold text-white hover:bg-white/30"
              >
                <VolumeX className="h-4 w-4" />
                {t.emergency.silenceAlarm}
              </button>
            )}
          </div>
        </div>

        <div className="space-y-4 p-6">
          <p className="text-sm font-medium text-slate-700">
            {language === "my"
              ? "သင်ချိတ်ဆက်ထားသောသူတစ်ဦးသည် အရေးပေါ်အချက်ပေးမှု ပေးပို့လိုက်ပါပြီ။ တည်နေရာကိုကြည့်ရှုပြီး အမြန်ဆက်သွယ်ပါ။"
              : "A connected person has triggered an emergency alert. View the location and contact them immediately."}
          </p>

          <div className="space-y-2 rounded-2xl border border-rose-100 bg-rose-50/70 p-4 text-sm">
            <div className="flex justify-between gap-2">
              <span className="font-medium text-slate-500">
                {language === "my" ? "အမည်" : "Name"}
              </span>
              <span className="font-bold text-slate-900">{incomingAlarmEvent.sender_name}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="font-medium text-slate-500">
                {language === "my" ? "တည်နေရာ" : "Location"}
              </span>
              <span className="font-semibold text-rose-800">
                {incomingAlarmEvent.place_label || "Location unavailable"}
              </span>
            </div>
            {incomingAlarmEvent.latitude != null && incomingAlarmEvent.longitude != null && (
              <div className="flex justify-between gap-2 text-xs">
                <span className="text-slate-500">GPS</span>
                <span className="font-mono text-slate-700">
                  {incomingAlarmEvent.latitude.toFixed(5)}, {incomingAlarmEvent.longitude.toFixed(5)}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-2 text-xs">
              <span className="text-slate-500">
                {language === "my" ? "အချိန်" : "Timestamp"}
              </span>
              <span className="text-slate-700">
                {formatLocalAndUtc(incomingAlarmEvent.created_at, language)}
              </span>
            </div>
            {incomingAlarmEvent.message && (
              <div className="mt-2 rounded-xl bg-white p-3 text-xs font-medium text-slate-800 border border-rose-100">
                “{incomingAlarmEvent.message}”
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Link
              href={`/map?focus=${incomingAlarmEvent.sender_id}`}
              onClick={silenceAlarm}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <MapPin className="h-4 w-4" />
              {t.emergency.viewLocation}
            </Link>
            {incomingAlarmEvent.sender_phone ? (
              <a
                href={`tel:${incomingAlarmEvent.sender_phone}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-50"
              >
                <Phone className="h-4 w-4 text-teal-700" />
                {t.emergency.callNow}
              </a>
            ) : (
              <Link
                href="/emergency"
                onClick={silenceAlarm}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-50"
              >
                {t.dashboard.openEmergency}
              </Link>
            )}
          </div>

          <button
            type="button"
            onClick={handleAcknowledge}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-rose-700"
          >
            <CheckCircle2 className="h-5 w-5" />
            {t.emergency.acknowledge}
          </button>
        </div>
      </div>
    </div>
  );
}
