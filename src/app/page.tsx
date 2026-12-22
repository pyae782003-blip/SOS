"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Globe,
  Lock,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { LanguageToggle } from "@/components/LanguageToggle";
import { AboutWebsiteBar } from "@/components/AboutWebsiteBar";

export default function LandingPage() {
  const { user, language, t, refreshAuth, refreshData } = useApp();
  const router = useRouter();

  const quickDemoLogin = async (email: string, password: string) => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (res.ok) {
      await refreshAuth();
      await refreshData();
      router.push("/dashboard");
    }
  };

  const icons = [MapPin, ShieldAlert, Lock, Globe];

  const freeFeatures =
    language === "my"
      ? [
          "အခမဲ့ အကောင့်ဖွင့်ပြီး ယုံကြည်ရသူများနှင့် ချိတ်ဆက်နိုင်မှု",
          "ကမ္ဘာအနှံ့ တိုက်ရိုက်တည်နေရာ မျှဝေမှုနှင့် အနီးကပ်မြေပုံချဲ့ကြည့်နိုင်မှု",
          "အရေးပေါ် SOS သတိပေးချက်နှင့် အချက်ပေးသံ အပြည့်အစုံ",
          "ဖုန်းစခရင်ပိတ်ထားချိန် (PWA + Notifications) အသိပေးချက် လက်ခံနိုင်မှု",
          "မြန်မာနှင့် အင်္ဂလိပ် နှစ်ဘာသာ အပြည့်အစုံ",
          "ငွေပေးချေရန် မလိုပါ — တည်နေရာဒေတာကို မည်သည့်အခါမျှ မရောင်းချပါ",
        ]
      : [
          "Free account with trusted family & friend connections",
          "Worldwide live GPS sharing with zoomable & fullscreen map",
          "Full Emergency SOS alerts and audible recipient alarms",
          "Installable PWA with notifications when phone screen is locked/off",
          "Complete Myanmar (မြန်မာ) & English bilingual interface",
          "No paid plans or fees — location data is never sold",
        ];

  return (
    <div className={`min-h-screen bg-slate-50 ${language === "my" ? "lang-my" : ""}`}>
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-slate-900 text-white shadow-sm">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-slate-900">NEARLY</span>
              <span className="ml-2 hidden rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 sm:inline">
                {t.tagline}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <LanguageToggle compact />
            {user ? (
              <Link
                href="/dashboard"
                className="rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-teal-800 sm:text-sm"
              >
                {t.landing.ctaDashboard}
              </Link>
            ) : (
              <>
                <Link
                  href="/auth/login"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 sm:px-3.5 sm:text-sm"
                >
                  {t.nav.login}
                </Link>
                <Link
                  href="/auth/register"
                  className="rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white shadow-xs hover:bg-teal-800 sm:px-4 sm:text-sm"
                >
                  {t.nav.register}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* About Website & Screen-Off Guide Bar */}
      <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
        <AboutWebsiteBar defaultOpen />
      </div>

      {/* Hero */}
      <section className="relative mt-4 overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-teal-950 text-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(20,184,166,0.22),transparent_45%),radial-gradient(circle_at_80%_75%,rgba(225,29,72,0.18),transparent_45%)]" />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/15 px-3.5 py-1.5 text-xs font-semibold text-teal-200">
              <Sparkles className="h-3.5 w-3.5" />
              {t.landing.badge}
            </div>
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              {t.landing.heroTitle}
            </h1>
            <p className="max-w-2xl text-base text-slate-300 sm:text-lg">
              {t.landing.heroDesc}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href={user ? "/dashboard" : "/auth/register"}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg hover:bg-teal-400"
              >
                {user ? t.landing.ctaDashboard : t.landing.ctaPrimary}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!user && (
                <Link
                  href="/auth/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-teal-300/40 bg-teal-500/15 px-5 py-3.5 text-sm font-bold text-white hover:bg-teal-500/25"
                >
                  {t.nav.login}
                </Link>
              )}
              <button
                type="button"
                onClick={() => quickDemoLogin("aung@nearly.app", "Nearly123!")}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3.5 text-sm font-semibold text-white hover:bg-white/15"
              >
                <ShieldCheck className="h-4 w-4 text-teal-300" />
                {t.landing.ctaDemo}
              </button>
            </div>
          </div>

          {/* Interactive Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-md shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-emerald-300">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  100% FREE GLOBAL SAFETY
                </span>
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
                  UTC+6:30 / UTC+7
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between rounded-2xl bg-slate-900/70 p-3.5 border border-white/10">
                  <div>
                    <p className="text-sm font-bold">Ko Aung (ကိုအောင်)</p>
                    <p className="text-xs text-teal-300">Bangkok, Thailand • 13.7563, 100.5018</p>
                  </div>
                  <span className="rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300">
                    LIVE
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-2xl bg-slate-900/70 p-3.5 border border-white/10">
                  <div>
                    <p className="text-sm font-bold">May Thu (မေသူ)</p>
                    <p className="text-xs text-teal-300">Yangon, Myanmar • 16.8409, 96.1735</p>
                  </div>
                  <span className="rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300">
                    CONNECTED
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-rose-400/40 bg-rose-600/20 p-3.5">
                <div className="flex items-center gap-2 text-xs font-extrabold text-rose-200">
                  <ShieldAlert className="h-4 w-4 text-rose-400" />
                  EMERGENCY SOS READY
                </div>
                <p className="mt-1 text-xs text-rose-100/90">
                  {language === "my"
                    ? "အရေးပေါ်အခြေအနေတွင် ချိတ်ဆက်ထားသူထံ ဘာသာစကားအလိုက် အချက်ပေးသံဖြင့် ချက်ချင်းပေးပို့သည်။"
                    : "Triggers instant localized alerts & audible alarms to authorized contacts with one hold gesture."}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Features */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {t.landing.featuresTitle}
          </h2>
          <p className="mt-2 text-sm text-slate-600">{t.taglineSub}</p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {t.landing.features.map((feat, idx) => {
            const Icon = icons[idx];
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-teal-300 hover:shadow-md"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">{feat.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 100% Free Version Only */}
      <section className="border-t border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="rounded-3xl border-2 border-teal-600 bg-teal-50/40 p-8 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="inline-block rounded-full bg-teal-700 px-3 py-1 text-xs font-bold text-white">
                  {language === "my" ? "အခမဲ့ဗားရှင်း (FREE VERSION)" : "100% FREE VERSION"}
                </span>
                <h2 className="mt-2 text-2xl font-extrabold text-slate-900">
                  {language === "my"
                    ? "အားလုံးအတွက် အခမဲ့ ကိုယ်ရေးလုံခြုံရေး"
                    : "Free Personal Safety for Everyone"}
                </h2>
              </div>
              <div className="text-right">
                <span className="text-4xl font-extrabold text-teal-800">$0</span>
                <span className="block text-xs font-semibold text-slate-500">
                  {language === "my" ? "အမြဲတမ်း အခမဲ့" : "Free forever"}
                </span>
              </div>
            </div>

            <ul className="mt-6 grid gap-3 sm:grid-cols-2 text-sm text-slate-700">
              {freeFeatures.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href={user ? "/dashboard" : "/auth/register"}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-bold text-white hover:bg-teal-800"
              >
                {user ? t.landing.ctaDashboard : t.landing.ctaPrimary}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <p className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-4 text-center text-xs font-medium text-amber-900">
            {t.landing.limitationsNote}
          </p>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-slate-50 py-8 text-center text-xs text-slate-500">
        <p className="font-bold text-slate-700">NEARLY – Stay Close, Stay Safe.</p>
        <p className="mt-1">အဝေးမှာရှိနေပေမဲ့ အနီးမှာရှိသလို လုံခြုံစိတ်ချစေမယ်။</p>
      </footer>
    </div>
  );
}
