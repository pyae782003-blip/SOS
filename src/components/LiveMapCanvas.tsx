"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import type { ConnectedUserLocation, EmergencyEventView, Language, LocationPoint } from "@/lib/types";
import { formatLocalAndUtc } from "@/lib/i18n";

interface LiveMapCanvasProps {
  myLocation: LocationPoint | null;
  myName: string;
  connectedLocations: ConnectedUserLocation[];
  activeEmergencies: EmergencyEventView[];
  focusUserId?: string | null;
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
  language,
  fitTrigger,
}: LiveMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const hasFittedInitialRef = useRef(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [15.3, 98.5], // Centered nicely between Yangon & Bangkok initially
      zoom: 6,
      zoomControl: true,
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

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerGroupRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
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

      if (peer.accuracy) {
        L.circle(pos, {
          radius: Math.min(Math.max(peer.accuracy, 25), 2500),
          color,
          fillColor: color,
          fillOpacity: 0.14,
          weight: 1,
        }).addTo(layer);
      }

      if (focusUserId && focusUserId === peer.user_id) {
        map.setView(pos, 13, { animate: true });
        marker.openPopup();
      }
    }

    if (!focusUserId && boundsPoints.length > 0 && (!hasFittedInitialRef.current || fitTrigger > 0)) {
      hasFittedInitialRef.current = true;
      if (boundsPoints.length === 1) {
        map.setView(boundsPoints[0], 13, { animate: true });
      } else {
        map.fitBounds(L.latLngBounds(boundsPoints), { padding: [55, 55], maxZoom: 13 });
      }
    }
  }, [myLocation, myName, connectedLocations, activeEmergencies, focusUserId, language, fitTrigger]);

  return (
    <div
      ref={containerRef}
      className="h-[440px] w-full rounded-2xl border border-slate-200 bg-slate-100 shadow-inner sm:h-[520px]"
    />
  );
}
