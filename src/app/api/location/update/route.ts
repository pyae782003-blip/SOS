import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { generateId } from "@/lib/crypto";
import { inferPlaceFromCoords } from "@/lib/location-status";
import { getActivePeerIdsForLocation } from "@/lib/queries";
import { publishToUsers } from "@/lib/realtime";
import { checkRateLimit } from "@/lib/rate-limit";

const updateSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().min(0).max(100000).optional().nullable(),
  speed: z.number().min(0).max(1000).optional().nullable(),
  heading: z.number().min(0).max(360).optional().nullable(),
  place_label: z.string().trim().max(160).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  country: z.string().trim().max(80).optional().nullable(),
  recorded_at: z.string().datetime().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const rl = checkRateLimit(`loc:${auth.user.id}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Location update rate limit exceeded." }, { status: 429 });
  }

  const parsed = updateSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid GPS coordinates.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const inferred = inferPlaceFromCoords(data.latitude, data.longitude);
  const placeLabel = data.place_label || inferred.placeLabel;
  const city = data.city || inferred.city;
  const country = data.country || inferred.country;
  const now = new Date().toISOString();
  const recordedAt = data.recorded_at || now;
  const locationId = generateId();

  const db = getDb();

  // Privacy-first retention: if history is disabled, keep only the latest point for live sharing
  if (!auth.user.location_history_enabled) {
    db.prepare("DELETE FROM locations WHERE user_id = ?").run(auth.user.id);
  } else {
    const cutoff = new Date(
      Date.now() - auth.user.location_retention_days * 24 * 60 * 60_000
    ).toISOString();
    db.prepare("DELETE FROM locations WHERE user_id = ? AND recorded_at < ?").run(
      auth.user.id,
      cutoff
    );
  }

  db.prepare(`
    INSERT INTO locations (
      id, user_id, latitude, longitude, accuracy, speed, heading,
      place_label, country, city, recorded_at, received_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    locationId,
    auth.user.id,
    data.latitude,
    data.longitude,
    data.accuracy ?? null,
    data.speed ?? null,
    data.heading ?? null,
    placeLabel,
    country,
    city,
    recordedAt,
    now
  );

  // Only broadcast to authorized peers when sharing is enabled
  if (auth.user.is_sharing_location) {
    const peerIds = getActivePeerIdsForLocation(auth.user.id);
    if (peerIds.length > 0) {
      publishToUsers(peerIds, "location_update", {
        user_id: auth.user.id,
        full_name: auth.user.full_name,
        latitude: data.latitude,
        longitude: data.longitude,
        accuracy: data.accuracy ?? null,
        speed: data.speed ?? null,
        heading: data.heading ?? null,
        place_label: placeLabel,
        city,
        country,
        recorded_at: recordedAt,
        received_at: now,
      });
    }
  }

  return NextResponse.json({
    location: {
      id: locationId,
      user_id: auth.user.id,
      latitude: data.latitude,
      longitude: data.longitude,
      accuracy: data.accuracy ?? null,
      speed: data.speed ?? null,
      heading: data.heading ?? null,
      place_label: placeLabel,
      city,
      country,
      recorded_at: recordedAt,
      received_at: now,
    },
    sharing_active: auth.user.is_sharing_location,
  });
}
