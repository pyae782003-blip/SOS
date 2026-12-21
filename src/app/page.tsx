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

  const plans = [
    {
      name: "Free",
      price: "$0",
      period: "/mo",
      highlight: false,
      features:
        language === "my"
          ? [
              "အခြေခံ အကောင့်နှင့် ၁-၁ ချိတ်ဆက်မှု",
              "တိုက်ရိုက်တည်နေရာ မျှဝေမှု",
              "အရေးပေါ် SOS သတိပေးချက် ပို့/လက်ခံ",
              "မြန်မာနှင့် အင်္ဂလိပ် နှစ်ဘာသာ",
            ]
          : [
              "Basic account & 1-to-1 trusted connection",
              "Global live location sharing",
              "Full Emergency SOS sending & reception",
              "Myanmar & English bilingual UI",
            ],
    },
    {
      name: "Premium",
      price: "$4.99",
      period: "/mo",
      highlight: true,
      features:
        language === "my"
          ? [
              "လူ ၅ ဦးအထိ ချိတ်ဆက်နိုင်မှု",
              "တည်နေရာမှတ်တမ်း ရက် ၃၀ အထိ",
              "စက်ပစ္စည်းစီမံခန့်ခွဲမှုနှင့် အဆင့်မြင့်လုံခြုံရေး",
              "ဦးစားပေး အသိပေးချက်စနစ်",
            ]
          : [
              "Up to 5 trusted connections",
              "Extended configurable location history",
              "Advanced safety & device controls",
              "Priority SOS delivery telemetry",
            ],
    },
    {
      name: "Family",
      price: "$9.99",
      period: "/mo",
      highlight: false,
      features:
        language === "my"
          ? [
              "မိသားစုဝင် ၁၀ ဦးအထိ ချိတ်ဆက်မှု",
              "အဖွဲ့လိုက် အရေးပေါ် SOS ချိတ်ဆက်မှု",
              "မိသားစု တည်နေရာ ဒက်ရှ်ဘုတ်",
              "နိုင်ငံတကာ ခရီးသွား လုံခြုံရေးအထောက်အကူ",
            ]
          : [
              "Up to 10 family members",
              "Shared group emergency contacts",
              "Family safety dashboard",
              "Built for international households",
            ],
    },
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

          <div className="flex items-center gap-2.5">
            <LanguageToggle />
            {user ? (
              <Link
                href="/dashboard"
                className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-teal-800"
              >
                {t.landing.ctaDashboard}
              </Link>
            ) : (
              <>
                <Link
                  href="/auth/login"
                  className="hidden rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 sm:inline-block"
                >
                  {t.nav.login}
                </Link>
                <Link
                  href="/auth/register"
                  className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-teal-800"
                >
                  {t.nav.register}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-teal-950 text-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(20,184,166,0.22),transparent_45%),radial-gradient(circle_at_80%_75%,rgba(225,29,72,0.18),transparent_45%)]" />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-24">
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
                  LIVE CROSS-BORDER CONNECTION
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

      {/* Plans */}
      <section className="border-t border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
              {t.landing.plansTitle}
            </h2>
            <p className="mt-2 text-sm text-slate-600">{t.landing.plansSubtitle}</p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {plans.map((p) => (
              <div
                key={p.name}
                className={`rounded-2xl border p-6 ${
                  p.highlight
                    ? "border-teal-600 bg-teal-50/40 shadow-md ring-1 ring-teal-600"
                    : "border-slate-200 bg-white shadow-xs"
                }`}
              >
                <h3 className="text-lg font-extrabold text-slate-900">{p.name}</h3>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-slate-900">{p.price}</span>
                  <span className="text-sm text-slate-500">{p.period}</span>
                </div>
                <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/auth/register"
                  className={`mt-6 block w-full rounded-xl py-2.5 text-center text-sm font-bold transition ${
                    p.highlight
                      ? "bg-teal-700 text-white hover:bg-teal-800"
                      : "border border-slate-300 bg-white text-slate-900 hover:bg-slate-50"
                  }`}
                >
                  {t.landing.ctaPrimary}
                </Link>
              </div>
            ))}
          </div>

          <p className="mt-10 rounded-xl border border-amber-200 bg-amber-50 p-4 text-center text-xs font-medium text-amber-900">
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
