"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Info, ShieldCheck, Smartphone, Sparkles } from "lucide-react";
import { useApp } from "./AppProvider";

export function AboutWebsiteBar({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const { language } = useApp();
  const [open, setOpen] = useState(defaultOpen);

  const isMy = language === "my";

  return (
    <div className="rounded-2xl border border-teal-200 bg-gradient-to-r from-teal-50 via-white to-emerald-50 shadow-xs overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-teal-50/70"
        aria-expanded={open}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-white">
            <Info className="h-4 w-4" />
          </span>
          <p className="text-xs font-bold text-teal-950 sm:text-sm">
            {isMy
              ? "NEARLY ဝဘ်ဆိုက်အကြောင်း (100% အခမဲ့) • ဖုန်းစခရင်ပိတ်ထားချိန်လည်း အသုံးပြုနိုင်ပါသည်"
              : "About NEARLY (100% Free) • Works even when your phone screen is locked/off"}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-teal-800 border border-teal-200">
          {open
            ? isMy
              ? "ပိတ်ရန်"
              : "Hide"
            : isMy
              ? "အသေးစိတ်"
              : "Read Guide"}
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </span>
      </button>

      {open && (
        <div className="border-t border-teal-100 bg-white/80 px-4 py-4 grid gap-3 sm:grid-cols-3 text-xs text-slate-700">
          <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 font-extrabold text-teal-900">
              <Sparkles className="h-4 w-4 text-teal-600" />
              {isMy ? "ဝဘ်ဆိုက်အကြောင်း" : "What is NEARLY?"}
            </div>
            <p className="leading-relaxed">
              {isMy
                ? "NEARLY သည် မိသားစု၊ ချစ်သူနှင့် ယုံကြည်ရသူများကြား နိုင်ငံခြားရောက်နေလည်း တည်နေရာကို ကမ္ဘာ့မြေပုံပေါ်တွင် တိုက်ရိုက်ကြည့်ရှုနိုင်ပြီး အရေးပေါ် SOS အချက်ပေးနိုင်သော 100% အခမဲ့ လုံခြုံရေးပလက်ဖောင်းဖြစ်ပါသည်။"
                : "NEARLY is a 100% free global personal safety platform for consent-based live GPS sharing and instant Emergency SOS alerts across countries."}
            </p>
          </div>

          <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 font-extrabold text-emerald-900">
              <Smartphone className="h-4 w-4 text-emerald-700" />
              {isMy ? "ဖုန်းပိတ်ထားချိန် သုံးနိုင်ပုံ" : "Using When Phone Screen Is Off"}
            </div>
            <p className="leading-relaxed">
              {isMy
                ? "ဝဘ်ဆိုက်ကို ဖုန်း Home Screen ပေါ်သို့ Add to Home Screen (Install) လုပ်ပြီး Notifications ခွင့်ပြုချက်ဖွင့်ထားပါက ဖုန်းစခရင်ပိတ်ထားချိန် (Screen Locked) သို့မဟုတ် Browser ပိတ်ထားချိန်တွင်လည်း အင်တာနက်ရှိနေသရွေ့ အရေးပေါ်သတိပေးချက်များ လက်ခံရရှိနိုင်ပါသည်။ (ဖုန်းပါဝါလုံးဝပိတ်ထားပါက ဖုန်းပြန်ဖွင့်ချိန်တွင် ချက်ချင်းဝင်ရောက်ပါမည်။)"
                : "Install NEARLY to your phone's Home Screen (PWA) and enable Notifications to receive Emergency SOS alerts even when your screen is locked or the browser is closed (requires internet; if fully powered off, alerts deliver once powered back on)."}
            </p>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-teal-700" />
              {isMy ? "အခမဲ့နှင့် ကိုယ်ရေးလုံခြုံမှု" : "Free Forever & Privacy-First"}
            </div>
            <p className="leading-relaxed">
              {isMy
                ? "Paid Version မရှိဘဲ အဓိကလုံခြုံရေးစနစ်အားလုံးကို အခမဲ့အသုံးပြုနိုင်ပါသည်။ နှစ်ဦးသဘောတူ QR/Code ဖြင့်သာ ချိတ်ဆက်နိုင်ပြီး မိမိစိတ်ကြိုက် Pause သို့မဟုတ် Disconnect ချက်ချင်းလုပ်နိုင်ပါသည်။"
                : "No paid tiers or paywalls—every core safety feature is free. Connections require mutual QR/code consent, and you can Pause or Disconnect anytime."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
