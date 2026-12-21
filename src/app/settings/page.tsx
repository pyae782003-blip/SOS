"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Globe, Lock, ShieldCheck, Smartphone, Trash2, User } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { LanguageToggle } from "@/components/LanguageToggle";
import { formatLocalAndUtc } from "@/lib/i18n";

export default function SettingsPage() {
  const { user, sessions, language, t, refreshAuth, logout } = useApp();
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [historyEnabled, setHistoryEnabled] = useState(false);
  const [retentionDays, setRetentionDays] = useState(7);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name);
      setPhone(user.phone_number || "");
      setHistoryEnabled(user.location_history_enabled);
      setRetentionDays(user.location_retention_days);
    }
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/users/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ full_name: fullName, phone_number: phone || null }),
    });
    if (res.ok) {
      await refreshAuth();
      setMessage(language === "my" ? "ကိုယ်ရေးအချက်အလက် သိမ်းဆည်းပြီးပါပြီ။" : "Profile saved.");
    }
  };

  const handleSavePrivacy = async (clearHistory = false) => {
    const res = await fetch("/api/users/privacy", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        location_history_enabled: historyEnabled,
        location_retention_days: retentionDays,
        clear_location_history: clearHistory,
      }),
    });
    if (res.ok) {
      await refreshAuth();
      setMessage(
        clearHistory
          ? language === "my"
            ? "တည်နေရာမှတ်တမ်းများ ဖျက်ပြီးပါပြီ။"
            : "Stored location history cleared."
          : language === "my"
            ? "ကိုယ်ရေးလုံခြုံမှု ဆက်တင်များ သိမ်းဆည်းပြီးပါပြီ။"
            : "Privacy settings updated."
      );
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm(t.settings.confirmDelete)) return;
    const res = await fetch("/api/users/account", { method: "DELETE" });
    if (res.ok) {
      await logout();
      router.push("/");
    } else {
      const data = await res.json();
      setMessage(data.error || "Unable to delete account.");
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold text-slate-900">
            {language === "my" ? "အကောင့်နှင့် ကိုယ်ရေးလုံခြုံမှု ဆက်တင်များ" : "Account & Privacy Settings"}
          </h1>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1 text-xs font-extrabold text-teal-800">
            <ShieldCheck className="h-4 w-4" />
            {language === "my" ? "100% အခမဲ့ဗားရှင်း (Free)" : "100% Free Version"}
          </span>
        </div>

        {message && (
          <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-bold text-teal-900">
            {message}
          </div>
        )}

        {/* Profile & Language */}
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleSaveProfile}
            className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
          >
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <User className="h-4 w-4 text-teal-700" />
              {t.settings.profileSection}
            </h2>
            <div>
              <label className="block text-xs font-bold text-slate-700">{t.auth.fullName}</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">{t.auth.phone}</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-teal-800"
            >
              {t.settings.saveProfile}
            </button>
          </form>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
            <div>
              <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                <Globe className="h-4 w-4 text-teal-700" />
                {t.settings.languageSection}
              </h2>
              <div className="mt-3">
                <LanguageToggle />
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 space-y-3">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                <Lock className="h-4 w-4 text-teal-700" />
                {t.settings.privacySection}
              </h2>
              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={historyEnabled}
                  onChange={(e) => setHistoryEnabled(e.target.checked)}
                  className="h-4 w-4 rounded text-teal-700"
                />
                {t.settings.historyToggle}
              </label>
              <div className="flex items-center gap-3 text-xs">
                <span className="font-semibold text-slate-700">{t.settings.retentionDays}:</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={retentionDays}
                  onChange={(e) => setRetentionDays(Number(e.target.value))}
                  className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleSavePrivacy(false)}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  {t.settings.saveProfile}
                </button>
                <button
                  type="button"
                  onClick={() => handleSavePrivacy(true)}
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  {t.settings.clearHistory}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Active Sessions */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-3">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
            <Smartphone className="h-4 w-4 text-teal-700" />
            {t.settings.sessionsSection}
          </h2>
          <div className="space-y-2">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="flex flex-col justify-between gap-1 rounded-xl bg-slate-50 p-3 text-xs sm:flex-row sm:items-center"
              >
                <span className="truncate font-semibold text-slate-800 max-w-md">
                  {s.device_label}
                </span>
                <span className="text-slate-500">
                  Last active: {formatLocalAndUtc(s.last_seen_at, language)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Danger Zone */}
        {user?.role !== "admin" && (
          <div className="rounded-3xl border border-rose-200 bg-rose-50/40 p-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-rose-800">{t.settings.dangerSection}</h2>
              <p className="text-xs text-rose-700/80">{t.settings.confirmDelete}</p>
            </div>
            <button
              type="button"
              onClick={handleDeleteAccount}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-700"
            >
              <Trash2 className="h-4 w-4" />
              {t.settings.deleteAccount}
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
}
