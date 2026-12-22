import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbAll, dbGet, isPostgresMode } from "@/lib/db";
import type { SubscriptionView } from "@/lib/types";

export async function GET() {
  const storageMode = isPostgresMode() ? "postgres" : "sqlite_local";
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null, storage_mode: storageMode }, { status: 200 });
  }

  const [subscription, sessions, devices] = await Promise.all([
    dbGet<SubscriptionView>("SELECT * FROM subscriptions WHERE user_id = ?", [user.id]),
    dbAll(
      `SELECT id, device_label, ip_address, created_at, last_seen_at, expires_at
       FROM sessions
       WHERE user_id = ?
       ORDER BY last_seen_at DESC`,
      [user.id]
    ),
    dbAll(
      `SELECT *
       FROM user_devices
       WHERE user_id = ?
       ORDER BY last_active_at DESC`,
      [user.id]
    ),
  ]);

  return NextResponse.json({
    user,
    subscription: subscription ?? null,
    sessions,
    devices,
    storage_mode: storageMode,
  });
}
