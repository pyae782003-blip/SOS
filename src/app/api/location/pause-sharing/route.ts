import { NextResponse } from "next/server";
import { requireUser, logAuditEvent } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getActivePeerIdsForLocation } from "@/lib/queries";
import { publishToUsers } from "@/lib/realtime";

export async function POST() {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const db = getDb();
  const now = new Date().toISOString();
  db.prepare("UPDATE users SET is_sharing_location = 0, updated_at = ? WHERE id = ?").run(
    now,
    auth.user.id
  );

  const peers = getActivePeerIdsForLocation(auth.user.id);
  publishToUsers(peers, "connection_updated", {
    user_id: auth.user.id,
    is_sharing_location: false,
  });

  logAuditEvent(auth.user.id, "location.sharing_paused", auth.user.id);

  return NextResponse.json({ is_sharing_location: false, message: "Location sharing paused." });
}
