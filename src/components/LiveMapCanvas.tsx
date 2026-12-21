"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Maximize2, Minimize2, Minus, Plus } from "lucide-react";
import type { ConnectedUserLocation, EmergencyEventView, Language, LocationPoint } from "@/lib/types";
import { formatLocalAndUtc } from "@/lib/i18n";

interface LiveMapCanvasProps {
  myLocation: LocationPoint | null;
  myName: string;
  connectedLocations: ConnectedUserLocation[];
  activeEmergencies: EmergencyEventView[];
  focusUserId?: string | null;
  focusTrigger?: number;
  language: Language;
  fitTrigger: number;
}

function createPinIcon(color: string, label: string, pulse = false): L.DivIcon {
  const safeLabel = label.replace(/[<>&"]/g, "");
  return L.divIcon({
    className: "nearly-custom-marker",
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-85%);">
        <div style="background:${color};color:#fff;padding:3px 9px;border-radius:9999px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 4px 12px rgba(15,23,42,0.28);border:2px solid #fff;">
          ${safeLabel}
        </div>
        <div style="margin-top:3px;width:16px;height:16px;border-radius:9999px;background:${color};border:3px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,0.35);${
          pulse ? "animation:sosPulse 1.5s infinite;" : ""
        }"></div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export default function LiveMapCanvas({
  myLocation,
  myName,
  connectedLocations,
  activeEmergencies,
  focusUserId,
  focusTrigger = 0,
  language,
  fitTrigger,
}: LiveMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const markersByUserRef = useRef<Map<string, L.Marker>>(new Map());
  const hasFittedInitialRef = useRef(false);
  const lastFitTriggerRef = useRef(0);
  const lastFocusedKeyRef = useRef<string>("");

  const [expanded, setExpanded] = useState(false);

  // Initialize Leaflet map once with full zoom/touch/wheel controls
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [15.3, 98.5],
      zoom: 6,
      minZoom: 2,
      maxZoom: 19,
      zoomControl: false, // We provide crisp custom zoom + expand buttons
      scrollWheelZoom: true,
      touchZoom: true,
      doubleClickZoom: true,
      boxZoom: true,
      dragging: true,
    });

    const osmLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    });

    const satelliteLayer = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics",
        maxZoom: 19,
      }
    );

    const topoLayer = L.tileLayer("https://tile.opentopomap.org/{z}/{x}/{y}.png", {
      attribution:
        'Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, <a href="https://opentopomap.org">OpenTopoMap</a>',
      maxZoom: 17,
    });

    osmLayer.addTo(map);
    L.control
      .layers(
        {
          "Street Map": osmLayer,
          "Satellite": satelliteLayer,
          "Terrain": topoLayer,
        },
        undefined,
        { position: "topright" }
      )
      .addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Recalculate Leaflet container dimensions whenever fullscreen/expanded toggles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const timer = setTimeout(() => {
      map.invalidateSize({ animate: false });
    }, 120);
    return () => clearTimeout(timer);
  }, [expanded]);

  // Update markers WITHOUT hijacking the user's current zoom/pan position
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerGroupRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markersByUserRef.current.clear();

    const boundsPoints: L.LatLngExpression[] = [];
    const sosUserIds = new Set(
      activeEmergencies
        .filter((e) => !["cancelled", "resolved"].includes(e.event_status))
        .map((e) => e.sender_id)
    );

    if (myLocation) {
      const pos: L.LatLngExpression = [myLocation.latitude, myLocation.longitude];
      boundsPoints.push(pos);
      const marker = L.marker(pos, {
        icon: createPinIcon("#0f766e", `${myName} (You)`),
      });
      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.5">
          <strong>${myName} (You)</strong><br/>
          ${myLocation.place_label || ""}<br/>
          <span style="color:#475569">${myLocation.latitude.toFixed(5)}, ${myLocation.longitude.toFixed(5)}</span><br/>
          <span style="color:#64748b">${formatLocalAndUtc(myLocation.recorded_at, language)}</span>
        </div>`
      );
      marker.addTo(layer);
      markersByUserRef.current.set("self", marker);

      if (myLocation.accuracy) {
        L.circle(pos, {
          radius: Math.min(Math.max(myLocation.accuracy, 20), 2000),
          color: "#0f766e",
          fillColor: "#14b8a6",
          fillOpacity: 0.14,
          weight: 1,
        }).addTo(layer);
      }
    }

    for (const peer of connectedLocations) {
      if (peer.latitude == null || peer.longitude == null) continue;
      const pos: L.LatLngExpression = [peer.latitude, peer.longitude];
      boundsPoints.push(pos);

      const isSos = sosUserIds.has(peer.user_id);
      const color = isSos
        ? "#e11d48"
        : peer.status === "live"
          ? "#059669"
          : "#d97706";

      const marker = L.marker(pos, {
        icon: createPinIcon(
          color,
          isSos ? `SOS: ${peer.full_name}` : peer.full_name,
          isSos || peer.status === "live"
        ),
      });

      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.5">
          <strong>${peer.full_name}</strong> ${isSos ? '<span style="color:#e11d48;font-weight:800">[EMERGENCY SOS]</span>' : ""}<br/>
          ${peer.place_label || ""}<br/>
          <span style="color:#475569">${peer.latitude.toFixed(5)}, ${peer.longitude.toFixed(5)}</span><br/>
          <span style="color:#64748b">${formatLocalAndUtc(peer.recorded_at, language)}</span>
        </div>`
      );
      marker.addTo(layer);
      markersByUserRef.current.set(peer.user_id, marker);

      if (peer.accuracy) {
        L.circle(pos, {
          radius: Math.min(Math.max(peer.accuracy, 25), 2500),
          color,
          fillColor: color,
          fillOpacity: 0.14,
          weight: 1,
        }).addTo(layer);
      }
    }

    // Only auto-focus ONCE per user selection so the user can freely zoom in/out up to zoom 19!
    const focusKey = focusUserId ? `${focusUserId}:${focusTrigger}` : "";
    if (focusUserId && focusKey !== lastFocusedKeyRef.current) {
      const targetMarker = markersByUserRef.current.get(focusUserId);
      if (targetMarker) {
        lastFocusedKeyRef.current = focusKey;
        hasFittedInitialRef.current = true;
        map.setView(targetMarker.getLatLng(), 16, { animate: true });
        targetMarker.openPopup();
        return;
      }
    }

    // Only fit all bounds on initial load or when the user explicitly clicks "Fit All Markers"
    const shouldFit =
      boundsPoints.length > 0 &&
      (!hasFittedInitialRef.current || fitTrigger !== lastFitTriggerRef.current);

    if (shouldFit) {
      hasFittedInitialRef.current = true;
      lastFitTriggerRef.current = fitTrigger;
      if (boundsPoints.length === 1) {
        map.setView(boundsPoints[0], 15, { animate: true });
      } else {
        map.fitBounds(L.latLngBounds(boundsPoints), { padding: [55, 55], maxZoom: 15 });
      }
    }
  }, [
    myLocation,
    myName,
    connectedLocations,
    activeEmergencies,
    focusUserId,
    focusTrigger,
    language,
    fitTrigger,
  ]);

  const handleZoomIn = () => {
    mapRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    mapRef.current?.zoomOut();
  };

  return (
    <div
      className={
        expanded
          ? "fixed inset-0 z-[80] flex flex-col bg-slate-900/95 p-2 sm:p-4"
          : "relative"
      }
    >
      {/* Custom High-Visibility Zoom & Expand Controls */}
      <div className="absolute left-4 top-4 z-[30] flex flex-col gap-2">
        <button
          type="button"
          onClick={handleZoomIn}
          title={language === "my" ? "မြေပုံချဲ့ရန် (+)" : "Zoom In (+)"}
          aria-label="Zoom In"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-900 shadow-md transition hover:bg-teal-50 hover:text-teal-800 active:scale-95"
        >
          <Plus className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          title={language === "my" ? "မြေပုံချုံ့ရန် (-)" : "Zoom Out (-)"}
          aria-label="Zoom Out"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-900 shadow-md transition hover:bg-teal-50 hover:text-teal-800 active:scale-95"
        >
          <Minus className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          title={
            expanded
              ? language === "my"
                ? "ပုံမှန်အရွယ်ပြန်ချုံ့ရန်"
                : "Exit Fullscreen"
              : language === "my"
                ? "မြေပုံကို အပြည့်ချဲ့ကြည့်ရန်"
                : "Expand Fullscreen Map"
          }
          aria-label={expanded ? "Exit Fullscreen" : "Expand Map"}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-teal-300 bg-teal-700 text-white shadow-md transition hover:bg-teal-800 active:scale-95"
        >
          {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>

      {expanded && (
        <div className="mb-2 flex items-center justify-between px-1 text-white">
          <span className="text-xs font-bold">
            {language === "my"
              ? "ကမ္ဘာ့တိုက်ရိုက်မြေပုံ (လက်ချောင်းဖြင့် သို့မဟုတ် +/- ခလုတ်ဖြင့် အနီးကပ်ချဲ့ကြည့်နိုင်ပါသည်)"
              : "Fullscreen Live Map (Pinch, scroll, or tap + / - to zoom in closely)"}
          </span>
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-slate-900 hover:bg-slate-100"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            {language === "my" ? "ပိတ်ရန်" : "Close Fullscreen"}
          </button>
        </div>
      )}

      <div
        ref={containerRef}
        className={
          expanded
            ? "flex-1 w-full rounded-2xl border border-slate-700 bg-slate-100 shadow-2xl"
            : "h-[460px] w-full rounded-2xl border border-slate-200 bg-slate-100 shadow-inner sm:h-[560px]"
        }
      />
    </div>
  );
}
