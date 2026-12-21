import { NextRequest, NextResponse } from "next/server";
import { requireUser, logAuditEvent } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { createNotification, getEmergencyEventById } from "@/lib/queries";
import { publishUserEvent } from "@/lib/realtime";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ event_id: string }> }
) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { event_id } = await context.params;
  const event = getEmergencyEventById(event_id, auth.user.id);
  if (!event) {
    return NextResponse.json({ error: "Emergency event not found." }, { status: 404 });
  }

  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE emergency_events
    SET event_status = 'resolved', resolved_at = ?
    WHERE id = ?
  `).run(now, event_id);

  const notifyIds = new Set<string>([
    event.sender_id,
    ...event.recipients.map((r) => r.recipient_id),
  ]);
  notifyIds.delete(auth.user.id);

  for (const uid of notifyIds) {
    createNotification({
      userId: uid,
      type: "emergency_resolved",
      titleEn: `Emergency Event Resolved by ${auth.user.full_name}`,
      titleMy: `${auth.user.full_name} သည် အရေးပေါ်အခြေအနေကို ဖြေရှင်းပြီးကြောင်း မှတ်သားလိုက်ပါပြီ`,
      bodyEn: "The emergency alert has been marked as resolved.",
      bodyMy: "အရေးပေါ်သတိပေးချက်ကို ဖြေရှင်းပြီးစီးကြောင်း မှတ်သားပြီးပါပြီ။",
      metadata: { emergency_event_id: event_id },
    });
    const view = getEmergencyEventById(event_id, uid);
    if (view) publishUserEvent(uid, "emergency_updated", { event: view });
  }

  const updated = getEmergencyEventById(event_id, auth.user.id);
  if (updated) publishUserEvent(auth.user.id, "emergency_updated", { event: updated });

  logAuditEvent(auth.user.id, "emergency.resolved", event_id);

  return NextResponse.json({ event: updated, message: "Emergency event resolved." });
}
