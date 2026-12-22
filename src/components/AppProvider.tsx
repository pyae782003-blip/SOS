"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { dictionaries, type Dictionary } from "@/lib/i18n";
import { emergencyAlarm, showBrowserEmergencyNotification } from "@/lib/alarm";
import type {
  ConnectedUserLocation,
  ConnectionView,
  EmergencyEventView,
  Language,
  LocationPoint,
  NotificationItem,
  PublicUser,
  SubscriptionView,
} from "@/lib/types";

interface SessionItem {
  id: string;
  device_label: string;
  ip_address: string | null;
  created_at: string;
  last_seen_at: string;
  expires_at: string;
}

interface AppContextValue {
  user: PublicUser | null;
  subscription: SubscriptionView | null;
  sessions: SessionItem[];
  loading: boolean;
  language: Language;
  t: Dictionary;
  setLanguage: (lang: Language) => Promise<void>;
  refreshAuth: () => Promise<PublicUser | null>;
  refreshData: () => Promise<void>;
  logout: () => Promise<void>;
  connections: ConnectionView[];
  connectedLocations: ConnectedUserLocation[];
  myLocation: LocationPoint | null;
  emergencies: EmergencyEventView[];
  notifications: NotificationItem[];
  unreadCount: number;
  realtimeConnected: boolean;
  storageMode: "postgres" | "sqlite_local";
  gpsTracking: boolean;
  gpsError: string | null;
  startGpsTracking: () => void;
  stopGpsTracking: () => void;
  sendLocationPing: (coords?: {
    latitude: number;
    longitude: number;
    accuracy?: number;
    place_label?: string;
  }) => Promise<boolean>;
  incomingAlarmEvent: EmergencyEventView | null;
  dismissAlarmOverlay: () => void;
  silenceAlarm: () => void;
  alarmPlaying: boolean;
  triggerSos: (note?: string) => Promise<EmergencyEventView | null>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionView | null>(null);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [language, setLanguageState] = useState<Language>("en");

  const [connections, setConnections] = useState<ConnectionView[]>([]);
  const [connectedLocations, setConnectedLocations] = useState<ConnectedUserLocation[]>([]);
  const [myLocation, setMyLocation] = useState<LocationPoint | null>(null);
  const [emergencies, setEmergencies] = useState<EmergencyEventView[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [storageMode, setStorageMode] = useState<"postgres" | "sqlite_local">("postgres");

  const [gpsTracking, setGpsTracking] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const [incomingAlarmEvent, setIncomingAlarmEvent] = useState<EmergencyEventView | null>(null);
  const [alarmPlaying, setAlarmPlaying] = useState(false);
  const [volumeSosProgress, setVolumeSosProgress] = useState<number>(0);
  const seenAlarmIdsRef = useRef<Set<string>>(new Set());
  const langRef = useRef<Language>("en");
  const userRef = useRef<PublicUser | null>(null);

  useEffect(() => {
    langRef.current = language;
  }, [language]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Register PWA Service Worker
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem("nearly_lang");
      if (saved === "en" || saved === "my") {
        setLanguageState(saved);
      }
    }
  }, []);

  // Single lightweight /api/sync call (saves ~80%+ Netlify function & DB bandwidth)
  const refreshData = useCallback(async () => {
    try {
      const res = await fetch("/api/sync", { cache: "no-store" });
      if (!res.ok) {
        setRealtimeConnected(false);
        return;
      }
      const d = await res.json();
      setRealtimeConnected(true);
      setConnections(d.connections || []);
      setConnectedLocations(d.connected_users || []);
      setMyLocation(d.my_location || null);
      setNotifications(d.notifications || []);
      setUnreadCount(d.unread_count || 0);

      const events = (d.emergencies || []) as EmergencyEventView[];
      setEmergencies(events);

      const activeIncoming = events.find(
        (ev) =>
          !ev.is_sender &&
          (ev.event_status === "triggered" ||
            ev.event_status === "sending" ||
            ev.event_status === "delivered")
      );
      if (activeIncoming && !seenAlarmIdsRef.current.has(activeIncoming.id)) {
        seenAlarmIdsRef.current.add(activeIncoming.id);
        setIncomingAlarmEvent(activeIncoming);
        if (userRef.current?.alarm_sound_enabled !== false) {
          emergencyAlarm.start();
          setAlarmPlaying(true);
        }
        const isMy = langRef.current === "my";
        showBrowserEmergencyNotification({
          title: isMy ? "အရေးပေါ်သတိပေးချက်!" : "EMERGENCY ALERT!",
          body: isMy
            ? `${activeIncoming.sender_name} သည် အရေးပေါ် SOS ပေးပို့လိုက်ပါပြီ (${activeIncoming.place_label || "တည်နေရာကြည့်ရန်"})`
            : `${activeIncoming.sender_name} triggered an Emergency SOS (${activeIncoming.place_label || "View location"})`,
          url: "/emergency",
        });
      } else if (!activeIncoming) {
        setIncomingAlarmEvent((prev) => {
          if (prev) {
            emergencyAlarm.stop();
            setAlarmPlaying(false);
          }
          return null;
        });
      }
    } catch {
      setRealtimeConnected(false);
    }
  }, []);

  const refreshAuth = useCallback(async (): Promise<PublicUser | null> => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setUser(null);
        setLoading(false);
        return null;
      }
      const data = await res.json();
      setUser(data.user || null);
      setSubscription(data.subscription || null);
      setSessions(data.sessions || []);
      if (data.storage_mode === "postgres" || data.storage_mode === "sqlite_local") {
        setStorageMode(data.storage_mode);
      }
      if (data.user?.preferred_language) {
        setLanguageState(data.user.preferred_language);
        if (typeof window !== "undefined") {
          window.localStorage.setItem("nearly_lang", data.user.preferred_language);
        }
      }
      setLoading(false);
      return data.user || null;
    } catch {
      setLoading(false);
      return null;
    }
  }, []);

  useEffect(() => {
    refreshAuth().then((u) => {
      if (u) refreshData();
    });
  }, [refreshAuth, refreshData]);

  // Register web device metadata once per login
  useEffect(() => {
    if (!user || typeof window === "undefined") return;
    let deviceId = window.localStorage.getItem("nearly_device_id");
    if (!deviceId) {
      deviceId = `web-${Math.random().toString(36).slice(2, 12)}`;
      window.localStorage.setItem("nearly_device_id", deviceId);
    }
    const notifPerm =
      "Notification" in window ? Notification.permission : "default";
    fetch("/api/notifications/register-device", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_name: navigator.userAgent.includes("Mobile")
          ? "Mobile Web Browser"
          : "Desktop Web Browser",
        platform: "web",
        device_identifier: deviceId,
        notification_permission: notifPerm,
        location_permission: "prompt",
      }),
    }).catch(() => {});
  }, [user?.id]);

  // Low-data smart sync: 20s interval when visible + refresh on focus (keeps Netlify usage minimal!)
  useEffect(() => {
    if (!user) {
      setRealtimeConnected(false);
      return;
    }

    let closed = false;
    let es: EventSource | null = null;

    // Only open persistent SSE stream on localhost (avoids serverless timeout loops on Netlify)
    const isLocalHost =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

    if (isLocalHost) {
      es = new EventSource("/api/realtime/stream");
      es.onopen = () => setRealtimeConnected(true);
      es.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg.type !== "connected") {
            refreshData();
          }
        } catch {
          // Ignore
        }
      };
    }

    const pollTimer = setInterval(() => {
      if (!closed && typeof document !== "undefined" && document.visibilityState === "visible") {
        refreshData();
      }
    }, 20_000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshData();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      closed = true;
      clearInterval(pollTimer);
      document.removeEventListener("visibilitychange", onVisibility);
      es?.close();
    };
  }, [user?.id, refreshData]);

  const setLanguage = useCallback(
    async (lang: Language) => {
      setLanguageState(lang);
      if (typeof window !== "undefined") {
        window.localStorage.setItem("nearly_lang", lang);
      }
      if (user) {
        await fetch("/api/users/language", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preferred_language: lang }),
        }).catch(() => {});
        setUser((prev) => (prev ? { ...prev, preferred_language: lang } : null));
      }
    },
    [user]
  );

  const logout = useCallback(async () => {
    emergencyAlarm.stop();
    setAlarmPlaying(false);
    setIncomingAlarmEvent(null);
    if (watchIdRef.current !== null && typeof navigator !== "undefined") {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      setGpsTracking(false);
    }
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
    setConnections([]);
    setConnectedLocations([]);
    setEmergencies([]);
    setNotifications([]);
  }, []);

  const sendLocationPing = useCallback(
    async (coords?: {
      latitude: number;
      longitude: number;
      accuracy?: number;
      place_label?: string;
    }): Promise<boolean> => {
      const postLoc = async (payload: {
        latitude: number;
        longitude: number;
        accuracy?: number;
        speed?: number | null;
        heading?: number | null;
        place_label?: string;
      }) => {
        const res = await fetch("/api/location/update", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = await res.json();
          setMyLocation(data.location);
          setGpsError(null);
          return true;
        }
        return false;
      };

      if (coords) {
        return postLoc(coords);
      }

      if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
        setGpsError("Geolocation is not supported in this browser.");
        return false;
      }

      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            const ok = await postLoc({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
              speed: pos.coords.speed,
              heading: pos.coords.heading,
            });
            resolve(ok);
          },
          (err) => {
            setGpsError(err.message || "Unable to read GPS location.");
            resolve(false);
          },
          { enableHighAccuracy: true, timeout: 10000 }
        );
      });
    },
    []
  );

  const startGpsTracking = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGpsError("Geolocation is unavailable on this browser.");
      return;
    }
    if (watchIdRef.current !== null) return;
    setGpsTracking(true);
    setGpsError(null);

    let lastSentAt = 0;
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        // Low-data interval (~20s) to conserve Netlify & mobile data
        if (now - lastSentAt < 20_000) return;
        lastSentAt = now;
        sendLocationPing({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
      },
      (err) => {
        setGpsError(err.message);
        setGpsTracking(false);
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 12_000 }
    );
  }, [sendLocationPing]);

  const stopGpsTracking = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== "undefined") {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setGpsTracking(false);
  }, []);

  const silenceAlarm = useCallback(() => {
    emergencyAlarm.stop();
    setAlarmPlaying(false);
  }, []);

  const dismissAlarmOverlay = useCallback(() => {
    emergencyAlarm.stop();
    setAlarmPlaying(false);
    setIncomingAlarmEvent(null);
  }, []);

  const triggerSos = useCallback(
    async (note?: string): Promise<EmergencyEventView | null> => {
      let coords: { latitude?: number; longitude?: number } = {};
      if (myLocation) {
        coords = { latitude: myLocation.latitude, longitude: myLocation.longitude };
      }
      const res = await fetch("/api/emergency/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          emergency_type: "sos",
          message: note || null,
          ...coords,
        }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      await refreshData();
      return data.event || null;
    },
    [myLocation, refreshData]
  );

  const t = dictionaries[language];

  // Hold Volume-Up button (1.5s) to trigger Emergency SOS on supported browsers while site is open
  useEffect(() => {
    if (!user || typeof window === "undefined") return;

    const HOLD_MS = 1500;
    let holdStart: number | null = null;
    let timerId: ReturnType<typeof setInterval> | null = null;
    let fired = false;

    const reset = () => {
      holdStart = null;
      fired = false;
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
      setVolumeSosProgress(0);
    };

    const isVolumeUpKey = (e: KeyboardEvent) =>
      e.key === "AudioVolumeUp" || e.key === "VolumeUp" || e.code === "AudioVolumeUp";

    const onKeyDown = (e: KeyboardEvent) => {
      if (!isVolumeUpKey(e)) return;
      if (holdStart === null) {
        holdStart = Date.now();
        fired = false;
        timerId = setInterval(() => {
          if (holdStart === null) return;
          const pct = Math.min(100, Math.round(((Date.now() - holdStart) / HOLD_MS) * 100));
          setVolumeSosProgress(pct);
          if (pct >= 100 && !fired) {
            fired = true;
            reset();
            triggerSos("Volume-Up button SOS");
          }
        }, 80);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (!isVolumeUpKey(e)) return;
      reset();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", reset);
    return () => {
      reset();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", reset);
    };
  }, [user, triggerSos]);

  return (
    <AppContext.Provider
      value={{
        user,
        subscription,
        sessions,
        loading,
        language,
        t,
        setLanguage,
        refreshAuth,
        refreshData,
        logout,
        connections,
        connectedLocations,
        myLocation,
        emergencies,
        notifications,
        unreadCount,
        realtimeConnected,
        storageMode,
        gpsTracking,
        gpsError,
        startGpsTracking,
        stopGpsTracking,
        sendLocationPing,
        incomingAlarmEvent,
        dismissAlarmOverlay,
        silenceAlarm,
        alarmPlaying,
        triggerSos,
      }}
    >
      {children}
      {volumeSosProgress > 0 && (
        <div
          className="fixed bottom-20 left-1/2 z-[95] -translate-x-1/2 rounded-2xl border-2 border-rose-400 bg-rose-600 px-5 py-3 text-center text-xs font-extrabold text-white shadow-2xl"
          role="status"
        >
          {language === "my"
            ? `အသံမြှင့်ခလုတ် SOS ပို့နေသည်... ${volumeSosProgress}%`
            : `Volume-Up SOS holding... ${volumeSosProgress}%`}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return ctx;
}
