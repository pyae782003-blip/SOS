import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, logAuditEvent } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { generateId } from "@/lib/crypto";
import { publishToUsers } from "@/lib/realtime";

const blockSchema = z.object({
  user_id: z.string().min(1),
  action: z.enum(["block", "unblock"]).optional().default("block"),
});

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const parsed = blockSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "user_id is required." }, { status: 400 });
  }

  const targetId = parsed.data.user_id;
  if (targetId === auth.user.id) {
    return NextResponse.json({ error: "You cannot block yourself." }, { status: 400 });
  }

  const db = getDb();
  const now = new Date().toISOString();

  if (parsed.data.action === "unblock") {
    db.prepare(
      "DELETE FROM blocked_users WHERE blocker_id = ? AND blocked_user_id = ?"
    ).run(auth.user.id, targetId);
    logAuditEvent(auth.user.id, "user.unblocked", targetId);
    return NextResponse.json({ message: "User unblocked." });
  }

  db.prepare(`
    INSERT OR IGNORE INTO blocked_users (id, blocker_id, blocked_user_id, created_at)
    VALUES (?, ?, ?, ?)
  `).run(generateId(), auth.user.id, targetId, now);

  // Immediately disconnect any existing connection between both users
  const existing = db
    .prepare(`
      SELECT id FROM connections
      WHERE ((requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?))
        AND connection_status IN ('pending', 'active')
    `)
    .all(auth.user.id, targetId, targetId, auth.user.id) as Array<{ id: string }>;

  for (const conn of existing) {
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
    publishToUsers([auth.user.id, targetId], "connection_disconnected", {
      connection_id: conn.id,
      blocked: true,
    });
  }

  logAuditEvent(auth.user.id, "user.blocked", targetId);

  return NextResponse.json({ message: "User blocked and all sharing revoked." });
}
