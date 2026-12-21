import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, logAuditEvent, mapUserRow, type DbUserRow } from "@/lib/auth";
import { dbGet, dbRun } from "@/lib/db";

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

  const now = new Date().toISOString();
  await dbRun("UPDATE users SET full_name = ?, phone_number = ?, updated_at = ? WHERE id = ?", [
    parsed.data.full_name,
    parsed.data.phone_number || null,
    now,
    auth.user.id,
  ]);

  const row = await dbGet<DbUserRow>("SELECT * FROM users WHERE id = ?", [auth.user.id]);
  await logAuditEvent(auth.user.id, "user.profile_updated", auth.user.id);

  return NextResponse.json({
    user: row ? mapUserRow(row) : auth.user,
    message: "Profile updated.",
  });
}
