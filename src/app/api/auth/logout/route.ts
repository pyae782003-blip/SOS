import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { dbRun } from "@/lib/db";
import { sha256 } from "@/lib/crypto";
import {
  clearSessionCookie,
  getCurrentUser,
  logAuditEvent,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

export async function POST() {
  const user = await getCurrentUser();
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    await dbRun("DELETE FROM sessions WHERE token_hash = ?", [sha256(token)]);
  }

  if (user) {
    await logAuditEvent(user.id, "auth.logout", user.id);
  }

  const res = NextResponse.json({ message: "Signed out successfully." });
  clearSessionCookie(res);
  return res;
}
