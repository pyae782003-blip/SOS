"use client";

import { useApp } from "./AppProvider";
import { Globe } from "lucide-react";

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { language, setLanguage } = useApp();

  return (
    <div
      className="inline-flex items-center rounded-full border border-slate-200 bg-white p-0.5 text-xs font-semibold shadow-xs"
      role="group"
      aria-label="Language selection"
    >
      {!compact && <Globe className="ml-2 mr-1 h-3.5 w-3.5 text-slate-400" />}
      <button
        type="button"
        onClick={() => setLanguage("en")}
        className={`rounded-full px-2.5 py-1 transition ${
          language === "en"
            ? "bg-teal-700 text-white shadow-xs"
            : "text-slate-600 hover:text-slate-900"
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLanguage("my")}
        className={`rounded-full px-2.5 py-1 transition ${
          language === "my"
            ? "bg-teal-700 text-white shadow-xs"
            : "text-slate-600 hover:text-slate-900"
        }`}
      >
        မြန်မာ
      </button>
    </div>
  );
}
