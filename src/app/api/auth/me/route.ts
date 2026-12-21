import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { SubscriptionView } from "@/lib/types";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 200 });
  }

  const db = getDb();
  const subscription = db
    .prepare("SELECT * FROM subscriptions WHERE user_id = ?")
    .get(user.id) as SubscriptionView | undefined;

  const sessions = db
    .prepare(`
      SELECT id, device_label, ip_address, created_at, last_seen_at, expires_at
      FROM sessions
      WHERE user_id = ?
      ORDER BY last_seen_at DESC
    `)
    .all(user.id);

  const devices = db
    .prepare(`
      SELECT *
      FROM user_devices
      WHERE user_id = ?
      ORDER BY last_active_at DESC
    `)
    .all(user.id);

  return NextResponse.json({
    user,
    subscription: subscription ?? null,
    sessions,
    devices,
  });
}
