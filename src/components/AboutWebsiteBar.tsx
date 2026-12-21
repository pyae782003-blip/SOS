"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Info, ShieldCheck, Volume2, Sparkles } from "lucide-react";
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
              ? "NEARLY ဝဘ်ဆိုက်အကြောင်း (100% အခမဲ့) • Install မလိုဘဲ Browser မှ တိုက်ရိုက်သုံးနိုင်ပြီး အသံမြှင့်ခလုတ် SOS ပါဝင်ပါသည်"
              : "About NEARLY (100% Free) • Use directly in your browser without installing + Volume-Up SOS support"}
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
                ? "NEARLY သည် App Install သို့မဟုတ် Add to Home Screen လုပ်စရာမလိုဘဲ ဝဘ်ဆိုက်ထဲတွင် တစ်ကြိမ်ချိတ်ဆက်ထားရုံဖြင့် မိသားစုနှင့် ချစ်ခင်ရသူများကြား တည်နေရာကြည့်ရှုခြင်းနှင့် အရေးပေါ် SOS ပေးပို့နိုင်သော 100% အခမဲ့ လုံခြုံရေးပလက်ဖောင်းဖြစ်ပါသည်။"
                : "NEARLY is a 100% free personal safety platform that works directly in your browser without installing anything—just pair once on the website to share live locations and send Emergency SOS alerts."}
            </p>
          </div>

          <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 font-extrabold text-rose-900">
              <Volume2 className="h-4 w-4 text-rose-600" />
              {isMy ? "အသံမြှင့်ခလုတ် (Volume Up) SOS" : "Volume-Up Button SOS"}
            </div>
            <p className="leading-relaxed">
              {isMy
                ? "ဝဘ်ဆိုက်ဖွင့်ထားချိန်တွင် ပံ့ပိုးသောစက်ပစ္စည်းများ၌ အသံမြှင့်ခလုတ် (Volume Up) ကို ၁.၅ စက္ကန့် ဖိထားရုံဖြင့် SOS ခလုတ်နှိပ်သကဲ့သို့ ချက်ချင်းပေးပို့နိုင်ပါသည်။ (သတိပြုရန် – ဖုန်းစခရင်ပိတ်ထားချိန် သို့မဟုတ် ဝဘ်ဆိုက်ပိတ်ထားချိန်တွင် Android/iOS စနစ်လုံခြုံရေးကြောင့် Browser သက်သက်ဖြင့် Volume ခလုတ်ကို မဖမ်းယူနိုင်သေးပါ။ Screen ပိတ်ထားချိန် Volume ခလုတ် SOS အတွက် Android/iOS Mobile App လိုအပ်ပါသည်။)"
                : "While the website is open on supported devices, holding the Volume Up button for 1.5s triggers Emergency SOS just like holding the SOS button. (Note: Due to Android/iOS OS security rules, a plain website cannot read hardware Volume buttons while the screen is locked or browser is closed—a native mobile app is required for screen-off button triggers.)"}
            </p>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-teal-700" />
              {isMy ? "အခမဲ့နှင့် ကိုယ်ရေးလုံခြုံမှု" : "Free Forever & Privacy-First"}
            </div>
            <p className="leading-relaxed">
              {isMy
                ? "Paid Version မရှိဘဲ အားလုံးအခမဲ့ဖြစ်ပါသည်။ နှစ်ဦးသဘောတူ QR/Code ဖြင့်သာ ချိတ်ဆက်နိုင်ပြီး မိမိစိတ်ကြိုက် Pause သို့မဟုတ် Disconnect ချက်ချင်းလုပ်နိုင်ပါသည်။"
                : "100% free with no paid plans. Connections require mutual QR/code consent, and you can Pause or Disconnect anytime."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
