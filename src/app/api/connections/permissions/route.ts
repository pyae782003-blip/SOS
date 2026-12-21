import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, logAuditEvent } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { publishToUsers } from "@/lib/realtime";

const permSchema = z.object({
  connection_id: z.string().min(1),
  can_view_location: z.boolean().optional(),
  can_send_emergency: z.boolean().optional(),
  can_view_location_history: z.boolean().optional(),
  sharing_status: z.enum(["active", "paused"]).optional(),
});

export async function PUT(request: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const parsed = permSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid permissions payload." }, { status: 400 });
  }

  const db = getDb();
  const conn = db
    .prepare("SELECT * FROM connections WHERE id = ? AND connection_status = 'active'")
    .get(parsed.data.connection_id) as
    | { id: string; requester_id: string; recipient_id: string; sharing_status: string }
    | undefined;

  if (!conn || (conn.requester_id !== auth.user.id && conn.recipient_id !== auth.user.id)) {
    return NextResponse.json({ error: "Active connection not found." }, { status: 404 });
  }

  const now = new Date().toISOString();

  if (parsed.data.sharing_status) {
    db.prepare("UPDATE connections SET sharing_status = ? WHERE id = ?").run(
      parsed.data.sharing_status,
      conn.id
    );
  }

  const currentPerm = db
    .prepare("SELECT * FROM connection_permissions WHERE connection_id = ?")
    .get(conn.id) as
    | {
        can_view_location: number;
        can_send_emergency: number;
        can_view_location_history: number;
      }
    | undefined;

  if (currentPerm) {
    db.prepare(`
      UPDATE connection_permissions
      SET can_view_location = ?, can_send_emergency = ?, can_view_location_history = ?, permission_updated_at = ?
      WHERE connection_id = ?
    `).run(
      parsed.data.can_view_location !== undefined
        ? Number(parsed.data.can_view_location)
        : currentPerm.can_view_location,
      parsed.data.can_send_emergency !== undefined
        ? Number(parsed.data.can_send_emergency)
        : currentPerm.can_send_emergency,
      parsed.data.can_view_location_history !== undefined
        ? Number(parsed.data.can_view_location_history)
        : currentPerm.can_view_location_history,
      now,
      conn.id
    );
  }

  publishToUsers([conn.requester_id, conn.recipient_id], "connection_updated", {
    connection_id: conn.id,
  });

  logAuditEvent(auth.user.id, "connection.permissions_updated", conn.id, parsed.data);

  return NextResponse.json({ message: "Connection permissions updated." });
}
