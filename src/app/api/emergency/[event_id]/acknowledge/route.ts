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
  const db = getDb();

  const recipient = db
    .prepare(`
      SELECT er.*, e.sender_id, e.event_status
      FROM emergency_recipients er
      JOIN emergency_events e ON e.id = er.emergency_event_id
      WHERE er.emergency_event_id = ? AND er.recipient_id = ?
    `)
    .get(event_id, auth.user.id) as
    | { id: string; sender_id: string; event_status: string }
    | undefined;

  if (!recipient) {
    return NextResponse.json(
      { error: "You are not an authorized recipient of this emergency event." },
      { status: 404 }
    );
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE emergency_recipients
    SET delivery_status = 'acknowledged', acknowledged_at = ?
    WHERE id = ?
  `).run(now, recipient.id);

  if (recipient.event_status === "delivered" || recipient.event_status === "triggered") {
    db.prepare(`
      UPDATE emergency_events
      SET event_status = 'acknowledged'
      WHERE id = ?
    `).run(event_id);
  }

  createNotification({
    userId: recipient.sender_id,
    type: "emergency_sos",
    titleEn: `${auth.user.full_name} acknowledged your SOS alert`,
    titleMy: `${auth.user.full_name} သည် သင်၏ SOS သတိပေးချက်ကို လက်ခံမြင်တွေ့ပြီးပါပြီ`,
    bodyEn: "Help is aware of your alert and viewing your location.",
    bodyMy: "သင်၏အရေးပေါ်အခြေအနေကို သိရှိပြီး တည်နေရာကို ကြည့်ရှုနေပါသည်။",
    metadata: { emergency_event_id: event_id },
  });

  const senderView = getEmergencyEventById(event_id, recipient.sender_id);
  if (senderView) {
    publishUserEvent(recipient.sender_id, "emergency_updated", { event: senderView });
  }
  const myView = getEmergencyEventById(event_id, auth.user.id);
  if (myView) {
    publishUserEvent(auth.user.id, "emergency_updated", { event: myView });
  }

  logAuditEvent(auth.user.id, "emergency.acknowledged", event_id);

  return NextResponse.json({ event: myView, message: "Emergency alert acknowledged." });
}
