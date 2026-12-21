import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, logAuditEvent, mapUserRow } from "@/lib/auth";
import { getDb } from "@/lib/db";

const profileSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  phone_number: z.string().trim().max(30).optional().nullable(),
});

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  return NextResponse.json({ user: auth.user });
}

export async function PUT(request: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const parsed = profileSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid profile details." }, { status: 400 });
  }

  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE users SET full_name = ?, phone_number = ?, updated_at = ? WHERE id = ?
  `).run(parsed.data.full_name, parsed.data.phone_number || null, now, auth.user.id);

  const row = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(auth.user.id) as unknown as Parameters<typeof mapUserRow>[0];
  logAuditEvent(auth.user.id, "user.profile_updated", auth.user.id);

  return NextResponse.json({ user: mapUserRow(row), message: "Profile updated." });
}
