import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, logAuditEvent } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { generateId } from "@/lib/crypto";
import { inferPlaceFromCoords } from "@/lib/location-status";
import {
  createNotification,
  getEmergencyEventById,
  getLatestLocationForUser,
} from "@/lib/queries";
import { publishToUsers, publishUserEvent } from "@/lib/realtime";
import { checkRateLimit } from "@/lib/rate-limit";

const triggerSchema = z.object({
  emergency_type: z.string().trim().max(40).optional().default("sos"),
  message: z.string().trim().max(300).optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  place_label: z.string().trim().max(160).optional().nullable(),
});

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const rl = checkRateLimit(`sos:${auth.user.id}`, 6, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded for emergency triggers." },
      { status: 429 }
    );
  }

  const parsed = triggerSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid emergency trigger payload." }, { status: 400 });
  }

  const db = getDb();

  // Duplicate event prevention: if user triggered an active SOS within last 10 seconds, return it
  const tenSecAgo = new Date(Date.now() - 10_000).toISOString();
  const duplicate = db
    .prepare(`
      SELECT id FROM emergency_events
      WHERE sender_id = ?
        AND event_status IN ('triggered', 'sending', 'delivered', 'acknowledged')
        AND created_at >= ?
      ORDER BY created_at DESC
      LIMIT 1
    `)
    .get(auth.user.id, tenSecAgo) as { id: string } | undefined;

  if (duplicate) {
    const existing = getEmergencyEventById(duplicate.id, auth.user.id);
    return NextResponse.json({
      event: existing,
      deduplicated: true,
      message: "Active emergency alert already sent.",
    });
  }

  // Capture provided location or latest stored authorized location
  const latestStored = getLatestLocationForUser(auth.user.id);
  let lat = parsed.data.latitude ?? latestStored?.latitude ?? null;
  let lng = parsed.data.longitude ?? latestStored?.longitude ?? null;
  let placeLabel = parsed.data.place_label ?? latestStored?.place_label ?? null;
  const locTimestamp =
    parsed.data.latitude != null ? new Date().toISOString() : latestStored?.recorded_at ?? null;

  if (lat != null && lng != null && !placeLabel) {
    placeLabel = inferPlaceFromCoords(lat, lng).placeLabel;
  }

  // Find all authorized active emergency recipients
  const recipientRows = db
    .prepare(`
      SELECT
        u.id AS recipient_id,
        u.full_name,
        u.preferred_language
      FROM connections c
      JOIN connection_permissions cp ON cp.connection_id = c.id
      JOIN users u ON u.id = CASE WHEN c.requester_id = ? THEN c.recipient_id ELSE c.requester_id END
      WHERE (c.requester_id = ? OR c.recipient_id = ?)
        AND c.connection_status = 'active'
        AND cp.can_send_emergency = 1
        AND u.account_status = 'active'
    `)
    .all(auth.user.id, auth.user.id, auth.user.id) as Array<{
    recipient_id: string;
    full_name: string;
    preferred_language: "en" | "my";
  }>;

  const eventId = generateId();
  const now = new Date().toISOString();
  const initialStatus = recipientRows.length > 0 ? "delivered" : "delivery_failed";

  db.prepare(`
    INSERT INTO emergency_events (
      id, sender_id, emergency_type, message, latitude, longitude, place_label,
      location_timestamp, event_status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    eventId,
    auth.user.id,
    parsed.data.emergency_type,
    parsed.data.message || null,
    lat,
    lng,
    placeLabel,
    locTimestamp,
    initialStatus,
    now
  );

  // Also refresh sender's latest location if live coordinates were captured during SOS
  if (parsed.data.latitude != null && parsed.data.longitude != null) {
    const inferred = inferPlaceFromCoords(parsed.data.latitude, parsed.data.longitude);
    db.prepare(`
      INSERT INTO locations (
        id, user_id, latitude, longitude, accuracy, place_label, country, city, recorded_at, received_at
      ) VALUES (?, ?, ?, ?, 10, ?, ?, ?, ?, ?)
    `).run(
      generateId(),
      auth.user.id,
      parsed.data.latitude,
      parsed.data.longitude,
      placeLabel || inferred.placeLabel,
      inferred.country,
      inferred.city,
      now,
      now
    );
  }

  const locationDisplay = placeLabel || "Location unavailable";

  for (const r of recipientRows) {
    db.prepare(`
      INSERT INTO emergency_recipients (
        id, emergency_event_id, recipient_id, delivery_status, delivered_at
      ) VALUES (?, ?, ?, 'delivered', ?)
    `).run(generateId(), eventId, r.recipient_id, now);

    // Localized emergency message matching SRS Section 10.1
    createNotification({
      userId: r.recipient_id,
      type: "emergency_sos",
      titleEn: "EMERGENCY ALERT!",
      titleMy: "အရေးပေါ်သတိပေးချက်!",
      bodyEn: `A connected person has triggered an emergency alert. Name: ${auth.user.full_name} • Location: ${locationDisplay}. Action: View the location and contact the person immediately.`,
      bodyMy: `သင်ချိတ်ဆက်ထားသောသူတစ်ဦးသည် အရေးပေါ်အချက်ပေးမှု ပေးပို့လိုက်ပါပြီ။ အမည်: ${auth.user.full_name} • တည်နေရာ: ${locationDisplay}။ လုပ်ဆောင်ရန်: တည်နေရာကိုကြည့်ရှုပြီး အမြန်ဆက်သွယ်ပါ။`,
      channel: "web_sse",
      metadata: {
        emergency_event_id: eventId,
        sender_id: auth.user.id,
        sender_name: auth.user.full_name,
        latitude: lat,
        longitude: lng,
        place_label: locationDisplay,
      },
    });
  }

  const eventView = getEmergencyEventById(eventId, auth.user.id);

  // Broadcast real-time SOS alarm trigger to every recipient + update sender
  for (const r of recipientRows) {
    const recipientView = getEmergencyEventById(eventId, r.recipient_id);
    if (recipientView) {
      publishUserEvent(r.recipient_id, "emergency_triggered", { event: recipientView });
    }
  }
  if (eventView) {
    publishToUsers([auth.user.id], "emergency_updated", { event: eventView });
  }

  logAuditEvent(auth.user.id, "emergency.triggered", eventId, {
    recipient_count: recipientRows.length,
    status: initialStatus,
  });

  return NextResponse.json(
    {
      event: eventView,
      recipients_notified: recipientRows.length,
      message:
        recipientRows.length > 0
          ? "Emergency SOS alert delivered to connected recipients."
          : "Emergency event logged, but no active emergency recipients are connected.",
    },
    { status: 201 }
  );
}
