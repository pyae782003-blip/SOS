"use client";

class EmergencyAlarmController {
  private audioCtx: AudioContext | null = null;
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private active = false;

  private playToneBurst() {
    if (typeof window === "undefined") return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.audioCtx) {
      this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx.state === "suspended") {
      this.audioCtx.resume().catch(() => {});
    }

    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(660, now + 0.18);
    osc.frequency.setValueAtTime(988, now + 0.36);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.28, now + 0.03);
    gain.gain.setValueAtTime(0.28, now + 0.52);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

    osc.connect(gain);
    gain.connect(this.audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.65);
  }

  start(durationMs?: number) {
    if (this.active) return;
    this.active = true;
    try {
      this.playToneBurst();
    } catch {
      // Autoplay blocked until user interacts
    }
    this.intervalId = setInterval(() => {
      try {
        this.playToneBurst();
      } catch {
        // Ignore
      }
    }, 1100);

    if (durationMs) {
      setTimeout(() => this.stop(), durationMs);
    }
  }

  stop() {
    this.active = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  isPlaying() {
    return this.active;
  }
}

export const emergencyAlarm = new EmergencyAlarmController();

interface NearlyNativeBridge {
  isNativeApp?: () => boolean;
  getNotificationStatus?: () => string;
  requestNotificationPermission?: () => string;
}

function getNativeBridge(): NearlyNativeBridge | null {
  if (typeof window === "undefined") return null;
  const bridge = (window as unknown as { NearlyNative?: NearlyNativeBridge }).NearlyNative;
  return bridge ?? null;
}

export function getNotificationPermissionStatus(): NotificationPermission {
  if (typeof window === "undefined") return "default";
  const native = getNativeBridge();
  if (native?.getNotificationStatus) {
    const status = native.getNotificationStatus();
    if (status === "granted" || status === "denied" || status === "default") {
      return status;
    }
  }
  if ("Notification" in window) {
    return Notification.permission;
  }
  return "default";
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === "undefined") return "denied";
  const native = getNativeBridge();
  if (native?.requestNotificationPermission) {
    const res = native.requestNotificationPermission();
    return res === "granted" ? "granted" : res === "denied" ? "denied" : "default";
  }
  if (!("Notification" in window)) {
    return "denied";
  }
  if (Notification.permission === "granted") return "granted";
  return Notification.requestPermission();
}

export function showBrowserEmergencyNotification(params: {
  title: string;
  body: string;
  url?: string;
}) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  try {
    const notif = new Notification(params.title, {
      body: params.body,
      tag: "nearly-emergency-sos",
      requireInteraction: true,
    });
    notif.onclick = () => {
      window.focus();
      if (params.url) {
        window.location.href = params.url;
      }
      notif.close();
    };
  } catch {
    // Fallback silently
  }
}
