import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getConnectionsForUser } from "@/lib/queries";
import { getDb } from "@/lib/db";

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const connections = getConnectionsForUser(auth.user.id);
  const db = getDb();
  const blocked = db
    .prepare(`
      SELECT b.id, b.blocked_user_id, b.created_at, u.full_name, u.email
      FROM blocked_users b
      JOIN users u ON u.id = b.blocked_user_id
      WHERE b.blocker_id = ?
      ORDER BY b.created_at DESC
    `)
    .all(auth.user.id);

  return NextResponse.json({ connections, blocked });
}
