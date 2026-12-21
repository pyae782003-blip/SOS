import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, logAuditEvent } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { createNotification, getEmergencyEventById } from "@/lib/queries";
import { publishUserEvent } from "@/lib/realtime";

const cancelSchema = z.object({
  event_id: z.string().min(1),
});

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const parsed = cancelSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "event_id is required." }, { status: 400 });
  }

  const db = getDb();
  const ev = db
    .prepare("SELECT * FROM emergency_events WHERE id = ?")
    .get(parsed.data.event_id) as
    | { id: string; sender_id: string; event_status: string }
    | undefined;

  if (!ev) {
    return NextResponse.json({ error: "Emergency event not found." }, { status: 404 });
  }

  if (ev.sender_id !== auth.user.id) {
    return NextResponse.json(
      { error: "Only the sender who triggered this SOS can cancel it." },
      { status: 403 }
    );
  }

  if (ev.event_status === "cancelled" || ev.event_status === "resolved") {
    return NextResponse.json(
      { error: `Emergency event is already ${ev.event_status}.` },
      { status: 409 }
    );
  }

  const now = new Date().toISOString();
  // Never silently delete: record cancellation timestamp & preserve audit trail
  db.prepare(`
    UPDATE emergency_events
    SET event_status = 'cancelled', cancelled_at = ?
    WHERE id = ?
  `).run(now, ev.id);

  const recipients = db
    .prepare("SELECT recipient_id FROM emergency_recipients WHERE emergency_event_id = ?")
    .all(ev.id) as Array<{ recipient_id: string }>;

  for (const r of recipients) {
    createNotification({
      userId: r.recipient_id,
      type: "emergency_cancelled",
      titleEn: `Emergency Alert Cancelled by ${auth.user.full_name}`,
      titleMy: `${auth.user.full_name} သည် အရေးပေါ်သတိပေးချက်ကို ပယ်ဖျက်လိုက်ပါပြီ`,
      bodyEn: `${auth.user.full_name} marked the emergency SOS alert as cancelled (false alarm / safe). Your connection remains active.`,
      bodyMy: `${auth.user.full_name} သည် အရေးပေါ် SOS ကို ပယ်ဖျက်လိုက်ပါပြီ (ဘေးကင်းပါသည်)။ သင်တို့၏ ချိတ်ဆက်မှုမှာ ဆက်လက်တည်ရှိနေပါသည်။`,
      metadata: { emergency_event_id: ev.id },
    });

    const recipientView = getEmergencyEventById(ev.id, r.recipient_id);
    if (recipientView) {
      publishUserEvent(r.recipient_id, "emergency_updated", { event: recipientView });
    }
  }

  const senderView = getEmergencyEventById(ev.id, auth.user.id);
  if (senderView) {
    publishUserEvent(auth.user.id, "emergency_updated", { event: senderView });
  }

  logAuditEvent(auth.user.id, "emergency.cancelled", ev.id);

  return NextResponse.json({
    event: senderView,
    message: "Emergency alert cancelled and recipients notified.",
  });
}
