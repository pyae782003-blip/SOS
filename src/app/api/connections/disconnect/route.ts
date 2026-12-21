import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, logAuditEvent } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { createNotification } from "@/lib/queries";
import { publishToUsers } from "@/lib/realtime";

const disconnectSchema = z.object({
  connection_id: z.string().min(1),
});

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const parsed = disconnectSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "connection_id is required." }, { status: 400 });
  }

  const db = getDb();
  const conn = db
    .prepare("SELECT * FROM connections WHERE id = ?")
    .get(parsed.data.connection_id) as
    | { id: string; requester_id: string; recipient_id: string; connection_status: string }
    | undefined;

  if (!conn || (conn.requester_id !== auth.user.id && conn.recipient_id !== auth.user.id)) {
    return NextResponse.json({ error: "Connection not found." }, { status: 404 });
  }

  const now = new Date().toISOString();
  const peerId = conn.requester_id === auth.user.id ? conn.recipient_id : conn.requester_id;

  // Revoke connection & permissions atomically
  db.prepare(`
    UPDATE connections
    SET connection_status = 'disconnected', sharing_status = 'stopped', disconnected_at = ?
    WHERE id = ?
  `).run(now, conn.id);

  db.prepare(`
    UPDATE connection_permissions
    SET can_view_location = 0, can_send_emergency = 0, can_view_location_history = 0, permission_updated_at = ?
    WHERE connection_id = ?
  `).run(now, conn.id);

  createNotification({
    userId: peerId,
    type: "connection_disconnected",
    titleEn: `${auth.user.full_name} disconnected location sharing`,
    titleMy: `${auth.user.full_name} သည် ချိတ်ဆက်မှုကို ဖြုတ်လိုက်ပါပြီ`,
    bodyEn: "Location access and Emergency SOS permissions between both accounts have been revoked.",
    bodyMy: "အကောင့်နှစ်ခုအကြား တည်နေရာကြည့်ရှုခွင့်နှင့် အရေးပေါ် SOS ခွင့်ပြုချက်များကို ရုပ်သိမ်းပြီးပါပြီ။",
    metadata: { connection_id: conn.id },
  });

  publishToUsers([auth.user.id, peerId], "connection_disconnected", {
    connection_id: conn.id,
    disconnected_by: auth.user.id,
  });

  logAuditEvent(auth.user.id, "connection.disconnected", conn.id, { peer_id: peerId });

  return NextResponse.json({
    message: "Connection disconnected and location access revoked.",
    connection_id: conn.id,
  });
}
