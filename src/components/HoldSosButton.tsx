"use client";

import { useEffect, useRef, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { useApp } from "./AppProvider";

interface HoldSosButtonProps {
  onTriggered: () => Promise<void> | void;
  disabled?: boolean;
  size?: "md" | "lg";
}

const HOLD_MS = 1500;

export function HoldSosButton({
  onTriggered,
  disabled = false,
  size = "lg",
}: HoldSosButtonProps) {
  const { t } = useApp();
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [sending, setSending] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const triggeredRef = useRef(false);

  const cancelHold = () => {
    setHolding(false);
    setProgress(0);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const beginHold = () => {
    if (disabled || sending) return;
    triggeredRef.current = false;
    setHolding(true);
    startRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startRef.current;
      const pct = Math.min(1, elapsed / HOLD_MS);
      setProgress(pct);
      if (pct >= 1 && !triggeredRef.current) {
        triggeredRef.current = true;
        cancelHold();
        setSending(true);
        Promise.resolve(onTriggered()).finally(() => setSending(false));
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const dim = size === "lg" ? 156 : 124;
  const stroke = 7;
  const radius = (dim - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - progress);

  return (
    <div className="flex flex-col items-center gap-3 select-none">
      <button
        type="button"
        disabled={disabled || sending}
        onPointerDown={beginHold}
        onPointerUp={cancelHold}
        onPointerLeave={cancelHold}
        onPointerCancel={cancelHold}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
            e.preventDefault();
            beginHold();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            cancelHold();
          }
        }}
        aria-label={t.emergency.holdToTrigger}
        className={`relative flex items-center justify-center rounded-full bg-gradient-to-br from-rose-600 to-red-700 text-white shadow-lg transition active:scale-95 focus:outline-none focus:ring-4 focus:ring-rose-300 disabled:opacity-60 ${
          holding ? "scale-95" : "sos-pulse hover:from-rose-500 hover:to-red-600"
        }`}
        style={{ width: dim, height: dim }}
      >
        <svg
          width={dim}
          height={dim}
          className="pointer-events-none absolute inset-0 -rotate-90"
        >
          <circle
            cx={dim / 2}
            cy={dim / 2}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth={stroke}
          />
          <circle
            cx={dim / 2}
            cy={dim / 2}
            r={radius}
            fill="none"
            stroke="#ffffff"
            strokeWidth={stroke}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <div className="z-10 flex flex-col items-center justify-center px-2 text-center">
          <ShieldAlert className={size === "lg" ? "mb-1 h-9 w-9" : "mb-0.5 h-7 w-7"} />
          <span className={size === "lg" ? "text-2xl font-extrabold tracking-wider" : "text-xl font-extrabold"}>
            SOS
          </span>
          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-100">
            {sending ? "..." : holding ? `${Math.round(progress * 100)}%` : "HOLD 1.5s"}
          </span>
        </div>
      </button>
      <p className="max-w-xs text-center text-xs font-medium text-slate-600">
        {sending
          ? t.emergency.triggering
          : holding
            ? t.dashboard.sosHolding
            : t.dashboard.sosHoldHint}
      </p>
    </div>
  );
}
