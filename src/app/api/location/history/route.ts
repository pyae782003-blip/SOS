import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET(request: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const targetUserId = request.nextUrl.searchParams.get("user_id") || auth.user.id;
  const db = getDb();

  if (targetUserId !== auth.user.id) {
    const allowed = db
      .prepare(`
        SELECT c.id
        FROM connections c
        JOIN connection_permissions cp ON cp.connection_id = c.id
        WHERE ((c.requester_id = ? AND c.recipient_id = ?) OR (c.requester_id = ? AND c.recipient_id = ?))
          AND c.connection_status = 'active'
          AND cp.can_view_location = 1
          AND cp.can_view_location_history = 1
      `)
      .get(auth.user.id, targetUserId, targetUserId, auth.user.id);

    if (!allowed) {
      return NextResponse.json(
        { error: "Not authorized to view location history for this user." },
        { status: 403 }
      );
    }
  }

  const history = db
    .prepare(`
      SELECT id, user_id, latitude, longitude, accuracy, speed, heading,
             place_label, country, city, recorded_at, received_at
      FROM locations
      WHERE user_id = ?
      ORDER BY recorded_at DESC
      LIMIT 50
    `)
    .all(targetUserId);

  return NextResponse.json({ history });
}
