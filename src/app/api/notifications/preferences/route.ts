import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, logAuditEvent } from "@/lib/auth";
import { getDb } from "@/lib/db";

const prefSchema = z.object({
  alarm_sound_enabled: z.boolean().optional(),
  push_notifications_enabled: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const parsed = prefSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid preferences payload." }, { status: 400 });
  }

  const db = getDb();
  const now = new Date().toISOString();
  const alarmSound =
    parsed.data.alarm_sound_enabled !== undefined
      ? Number(parsed.data.alarm_sound_enabled)
      : Number(auth.user.alarm_sound_enabled);
  const pushEnabled =
    parsed.data.push_notifications_enabled !== undefined
      ? Number(parsed.data.push_notifications_enabled)
      : Number(auth.user.push_notifications_enabled);

  db.prepare(`
    UPDATE users
    SET alarm_sound_enabled = ?, push_notifications_enabled = ?, updated_at = ?
    WHERE id = ?
  `).run(alarmSound, pushEnabled, now, auth.user.id);

  logAuditEvent(auth.user.id, "notifications.preferences_updated", auth.user.id, parsed.data);

  return NextResponse.json({
    alarm_sound_enabled: Boolean(alarmSound),
    push_notifications_enabled: Boolean(pushEnabled),
  });
}
