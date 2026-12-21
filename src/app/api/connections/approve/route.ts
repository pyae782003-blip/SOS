import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, logAuditEvent } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { createNotification } from "@/lib/queries";
import { publishToUsers } from "@/lib/realtime";

const approveSchema = z.object({
  connection_id: z.string().min(1),
});

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const parsed = approveSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "connection_id is required." }, { status: 400 });
  }

  const db = getDb();
  const conn = db
    .prepare("SELECT * FROM connections WHERE id = ?")
    .get(parsed.data.connection_id) as
    | {
        id: string;
        requester_id: string;
        recipient_id: string;
        connection_status: string;
      }
    | undefined;

  if (!conn) {
    return NextResponse.json({ error: "Connection not found." }, { status: 404 });
  }

  if (conn.recipient_id !== auth.user.id) {
    return NextResponse.json(
      { error: "Only the receiving user can approve this connection request." },
      { status: 403 }
    );
  }

  if (conn.connection_status !== "pending") {
    return NextResponse.json(
      { error: `Connection is already ${conn.connection_status}.` },
      { status: 409 }
    );
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE connections
    SET connection_status = 'active', sharing_status = 'active', approved_at = ?
    WHERE id = ?
  `).run(now, conn.id);

  createNotification({
    userId: conn.requester_id,
    type: "connection_approved",
    titleEn: `${auth.user.full_name} approved your connection`,
    titleMy: `${auth.user.full_name} သည် ချိတ်ဆက်မှုကို အတည်ပြုလိုက်ပါပြီ`,
    bodyEn: "Live location sharing and Emergency SOS alerts are now active.",
    bodyMy: "လက်ရှိတည်နေရာမျှဝေမှုနှင့် အရေးပေါ် SOS စတင်အသုံးပြုနိုင်ပါပြီ။",
    metadata: { connection_id: conn.id },
  });

  publishToUsers([conn.requester_id, conn.recipient_id], "connection_updated", {
    connection_id: conn.id,
    connection_status: "active",
  });

  logAuditEvent(auth.user.id, "connection.approved", conn.id, {
    peer_id: conn.requester_id,
  });

  return NextResponse.json({ message: "Connection approved.", connection_id: conn.id });
}
