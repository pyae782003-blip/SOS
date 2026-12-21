"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MapPin, Shield, UserCheck } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { LanguageToggle } from "@/components/LanguageToggle";

export default function LoginPage() {
  const { language, t, refreshAuth, refreshData } = useApp();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loginWith = async (targetEmail: string, targetPassword: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }
      const user = await refreshAuth();
      await refreshData();
      router.push(user?.role === "admin" ? "/admin" : "/dashboard");
    } catch {
      setError("Network error while signing in.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginWith(email, password);
  };

  return (
    <div className={`min-h-screen bg-slate-50 px-4 py-10 ${language === "my" ? "lang-my" : ""}`}>
      <div className="mx-auto max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-slate-900 text-white">
              <MapPin className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold text-slate-900">NEARLY</span>
          </Link>
          <LanguageToggle compact />
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
          <h1 className="text-2xl font-extrabold text-slate-900">{t.auth.loginTitle}</h1>
          <p className="mt-1 text-sm text-slate-500">{t.auth.loginSubtitle}</p>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700">{t.auth.email}</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">{t.auth.password}</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-teal-700 py-3 text-sm font-bold text-white shadow-xs hover:bg-teal-800 disabled:opacity-60"
            >
              {submitting ? "..." : t.auth.signInBtn}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-600">
            {t.auth.noAccount}{" "}
            <Link href="/auth/register" className="font-bold text-teal-700 hover:underline">
              {t.nav.register}
            </Link>
          </p>
        </div>

        {/* One-Click Demo Accounts */}
        <div className="rounded-3xl border border-teal-200 bg-teal-50/60 p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-teal-900">
            <UserCheck className="h-4 w-4 text-teal-700" />
            {t.auth.demoTitle}
          </div>
          <p className="text-xs text-teal-800/80">{t.auth.demoHint}</p>
          <div className="grid gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => loginWith("aung@nearly.app", "Nearly123!")}
              className="flex items-center justify-between rounded-xl border border-teal-200 bg-white px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 hover:border-teal-400"
            >
              <span>{t.auth.demoAung}</span>
              <span className="font-mono text-[11px] text-slate-400">aung@nearly.app</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => loginWith("may@nearly.app", "Nearly123!")}
              className="flex items-center justify-between rounded-xl border border-teal-200 bg-white px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 hover:border-teal-400"
            >
              <span>{t.auth.demoMay}</span>
              <span className="font-mono text-[11px] text-slate-400">may@nearly.app</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => loginWith("admin@nearly.app", "Admin123!")}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 hover:border-slate-400"
            >
              <span className="flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-slate-600" />
                {t.auth.demoAdmin}
              </span>
              <span className="font-mono text-[11px] text-slate-400">admin@nearly.app</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
