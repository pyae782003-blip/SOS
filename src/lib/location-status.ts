import type { LocationStatus } from "./types";

const STALE_THRESHOLD_SECONDS = 180; // 3 minutes -> never label stale data as "live"

export function computeLocationStatus(params: {
  isSharingEnabled: boolean;
  connectionSharingStatus: string;
  deviceLocationPermission?: string | null;
  recordedAt: string | null;
}): {
  status: LocationStatus;
  isStale: boolean;
  staleSeconds: number | null;
} {
  if (!params.isSharingEnabled || params.connectionSharingStatus === "paused") {
    return {
      status: "sharing_paused",
      isStale: true,
      staleSeconds: params.recordedAt
        ? Math.max(0, Math.floor((Date.now() - Date.parse(params.recordedAt)) / 1000))
        : null,
    };
  }

  if (params.deviceLocationPermission === "denied") {
    return {
      status: "permission_denied",
      isStale: true,
      staleSeconds: params.recordedAt
        ? Math.max(0, Math.floor((Date.now() - Date.parse(params.recordedAt)) / 1000))
        : null,
    };
  }

  if (!params.recordedAt) {
    return {
      status: "unavailable",
      isStale: true,
      staleSeconds: null,
    };
  }

  const ageSeconds = Math.max(
    0,
    Math.floor((Date.now() - Date.parse(params.recordedAt)) / 1000)
  );
  if (ageSeconds > STALE_THRESHOLD_SECONDS) {
    return {
      status: "last_known",
      isStale: true,
      staleSeconds: ageSeconds,
    };
  }

  return {
    status: "live",
    isStale: false,
    staleSeconds: ageSeconds,
  };
}

export function inferPlaceFromCoords(
  lat: number,
  lng: number
): { city: string; country: string; placeLabel: string } {
  // Known reference regions for offline-friendly display; client can also pass exact place labels
  const hubs = [
    { name: "Bangkok", country: "Thailand", lat: 13.7563, lng: 100.5018, radius: 0.7 },
    { name: "Chiang Mai", country: "Thailand", lat: 18.7883, lng: 98.9853, radius: 0.6 },
    { name: "Yangon", country: "Myanmar", lat: 16.8409, lng: 96.1735, radius: 0.7 },
    { name: "Mandalay", country: "Myanmar", lat: 21.9588, lng: 96.0891, radius: 0.6 },
    { name: "Naypyidaw", country: "Myanmar", lat: 19.7633, lng: 96.0785, radius: 0.5 },
    { name: "Singapore", country: "Singapore", lat: 1.3521, lng: 103.8198, radius: 0.4 },
    { name: "Kuala Lumpur", country: "Malaysia", lat: 3.139, lng: 101.6869, radius: 0.5 },
    { name: "Tokyo", country: "Japan", lat: 35.6762, lng: 139.6503, radius: 0.8 },
    { name: "London", country: "United Kingdom", lat: 51.5072, lng: -0.1276, radius: 0.7 },
    { name: "New York", country: "United States", lat: 40.7128, lng: -74.006, radius: 0.8 },
  ];

  for (const hub of hubs) {
    const dist = Math.hypot(lat - hub.lat, lng - hub.lng);
    if (dist <= hub.radius) {
      return {
        city: hub.name,
        country: hub.country,
        placeLabel: `${hub.name}, ${hub.country}`,
      };
    }
  }

  return {
    city: "Global GPS",
    country: "Worldwide",
    placeLabel: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
  };
}
