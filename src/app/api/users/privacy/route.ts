import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, logAuditEvent } from "@/lib/auth";
import { getDb } from "@/lib/db";

const privacySchema = z.object({
  is_sharing_location: z.boolean().optional(),
  location_history_enabled: z.boolean().optional(),
  location_retention_days: z.number().int().min(1).max(90).optional(),
  clear_location_history: z.boolean().optional(),
});

export async function PUT(request: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const parsed = privacySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid privacy settings." }, { status: 400 });
  }

  const db = getDb();
  const now = new Date().toISOString();

  const sharing =
    parsed.data.is_sharing_location !== undefined
      ? Number(parsed.data.is_sharing_location)
      : Number(auth.user.is_sharing_location);
  const historyEnabled =
    parsed.data.location_history_enabled !== undefined
      ? Number(parsed.data.location_history_enabled)
      : Number(auth.user.location_history_enabled);
  const retentionDays =
    parsed.data.location_retention_days ?? auth.user.location_retention_days;

  db.prepare(`
    UPDATE users
    SET is_sharing_location = ?, location_history_enabled = ?, location_retention_days = ?, updated_at = ?
    WHERE id = ?
  `).run(sharing, historyEnabled, retentionDays, now, auth.user.id);

  if (parsed.data.clear_location_history) {
    db.prepare("DELETE FROM locations WHERE user_id = ?").run(auth.user.id);
  }

  logAuditEvent(auth.user.id, "user.privacy_updated", auth.user.id, parsed.data);

  return NextResponse.json({
    is_sharing_location: Boolean(sharing),
    location_history_enabled: Boolean(historyEnabled),
    location_retention_days: retentionDays,
    message: "Privacy preferences updated.",
  });
}
