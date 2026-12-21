import { NextResponse } from "next/server";
import { requireUser, logAuditEvent } from "@/lib/auth";
import { dbRun } from "@/lib/db";
import { getActivePeerIdsForLocation } from "@/lib/queries";
import { publishToUsers } from "@/lib/realtime";

export async function POST() {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const now = new Date().toISOString();
  await dbRun("UPDATE users SET is_sharing_location = 1, updated_at = ? WHERE id = ?", [
    now,
    auth.user.id,
  ]);

  const peers = await getActivePeerIdsForLocation(auth.user.id);
  publishToUsers(peers, "connection_updated", {
    user_id: auth.user.id,
    is_sharing_location: true,
  });

  await logAuditEvent(auth.user.id, "location.sharing_started", auth.user.id);

  return NextResponse.json({ is_sharing_location: true, message: "Location sharing enabled." });
}
