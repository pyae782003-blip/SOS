import { NextResponse } from "next/server";
import { clearSessionCookie, logAuditEvent, requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function DELETE() {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  if (auth.user.role === "admin") {
    return NextResponse.json(
      { error: "Primary administrator account cannot be deleted from self-service." },
      { status: 400 }
    );
  }

  const db = getDb();
  const now = new Date().toISOString();

  // Delete sensitive location records and active sessions, disconnect relationships, soft-delete user
  db.prepare("DELETE FROM locations WHERE user_id = ?").run(auth.user.id);
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(auth.user.id);
  db.prepare(`
    UPDATE connections
    SET connection_status = 'disconnected', sharing_status = 'stopped', disconnected_at = ?
    WHERE requester_id = ? OR recipient_id = ?
  `).run(now, auth.user.id, auth.user.id);

  db.prepare(`
    UPDATE users
    SET account_status = 'deleted', is_sharing_location = 0, updated_at = ?
    WHERE id = ?
  `).run(now, auth.user.id);

  logAuditEvent(auth.user.id, "user.account_deleted", auth.user.id);

  const res = NextResponse.json({ message: "Account deleted and location data removed." });
  clearSessionCookie(res);
  return res;
}
