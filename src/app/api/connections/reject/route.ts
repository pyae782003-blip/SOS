import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, logAuditEvent } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { publishToUsers } from "@/lib/realtime";

const rejectSchema = z.object({
  connection_id: z.string().min(1),
});

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const parsed = rejectSchema.safeParse(await request.json().catch(() => ({})));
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

  if (conn.connection_status !== "pending") {
    return NextResponse.json({ error: "Only pending requests can be rejected." }, { status: 409 });
  }

  db.prepare(`
    UPDATE connections
    SET connection_status = 'rejected', sharing_status = 'stopped'
    WHERE id = ?
  `).run(conn.id);

  publishToUsers([conn.requester_id, conn.recipient_id], "connection_updated", {
    connection_id: conn.id,
    connection_status: "rejected",
  });

  logAuditEvent(auth.user.id, "connection.rejected", conn.id);

  return NextResponse.json({ message: "Connection request rejected." });
}
