import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const db = getDb();
  const rows = db
    .prepare(`
      SELECT *
      FROM notification_logs
      WHERE user_id = ?
      ORDER BY sent_at DESC
      LIMIT 50
    `)
    .all(auth.user.id) as Array<{
    id: string;
    user_id: string;
    notification_type: string;
    title_en: string;
    title_my: string;
    body_en: string;
    body_my: string;
    delivery_channel: string;
    delivery_status: string;
    metadata_json: string;
    sent_at: string;
    received_at: string | null;
    acknowledged_at: string | null;
  }>;

  const notifications = rows.map((r) => ({
    id: r.id,
    user_id: r.user_id,
    notification_type: r.notification_type,
    title_en: r.title_en,
    title_my: r.title_my,
    body_en: r.body_en,
    body_my: r.body_my,
    delivery_channel: r.delivery_channel,
    delivery_status: r.delivery_status,
    metadata: (() => {
      try {
        return JSON.parse(r.metadata_json || "{}");
      } catch {
        return {};
      }
    })(),
    sent_at: r.sent_at,
    received_at: r.received_at,
    acknowledged_at: r.acknowledged_at,
  }));

  const unreadCount = notifications.filter((n) => !n.acknowledged_at).length;

  return NextResponse.json({ notifications, unread_count: unreadCount });
}
