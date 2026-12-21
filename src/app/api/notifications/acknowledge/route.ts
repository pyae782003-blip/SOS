import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

const ackSchema = z.object({
  notification_id: z.string().optional(),
  acknowledge_all: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const parsed = ackSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const db = getDb();
  const now = new Date().toISOString();

  if (parsed.data.acknowledge_all) {
    db.prepare(`
      UPDATE notification_logs
      SET delivery_status = 'acknowledged', acknowledged_at = ?
      WHERE user_id = ? AND acknowledged_at IS NULL
    `).run(now, auth.user.id);
    return NextResponse.json({ message: "All notifications marked as read." });
  }

  if (parsed.data.notification_id) {
    db.prepare(`
      UPDATE notification_logs
      SET delivery_status = 'acknowledged', acknowledged_at = ?
      WHERE id = ? AND user_id = ?
    `).run(now, parsed.data.notification_id, auth.user.id);
    return NextResponse.json({ message: "Notification acknowledged." });
  }

  return NextResponse.json({ error: "Specify notification_id or acknowledge_all." }, { status: 400 });
}
