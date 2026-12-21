import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, logAuditEvent } from "@/lib/auth";
import { getDb } from "@/lib/db";

const updateUserSchema = z.object({
  user_id: z.string().min(1),
  account_status: z.enum(["active", "suspended"]),
});

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const q = (request.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const db = getDb();

  const users = q
    ? db
        .prepare(`
          SELECT u.id, u.full_name, u.email, u.phone_number, u.preferred_language,
                 u.role, u.account_status, u.is_sharing_location, u.created_at,
                 COALESCE(s.plan_id, 'free') as plan_id
          FROM users u
          LEFT JOIN subscriptions s ON s.user_id = u.id
          WHERE LOWER(u.full_name) LIKE ? OR LOWER(u.email) LIKE ?
          ORDER BY u.created_at DESC
          LIMIT 100
        `)
        .all(`%${q}%`, `%${q}%`)
    : db
        .prepare(`
          SELECT u.id, u.full_name, u.email, u.phone_number, u.preferred_language,
                 u.role, u.account_status, u.is_sharing_location, u.created_at,
                 COALESCE(s.plan_id, 'free') as plan_id
          FROM users u
          LEFT JOIN subscriptions s ON s.user_id = u.id
          ORDER BY u.created_at DESC
          LIMIT 100
        `)
        .all();

  return NextResponse.json({ users });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const parsed = updateUserSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status update." }, { status: 400 });
  }

  if (parsed.data.user_id === auth.user.id) {
    return NextResponse.json(
      { error: "Administrators cannot suspend their own active account." },
      { status: 400 }
    );
  }

  const db = getDb();
  const now = new Date().toISOString();
  db.prepare("UPDATE users SET account_status = ?, updated_at = ? WHERE id = ?").run(
    parsed.data.account_status,
    now,
    parsed.data.user_id
  );

  if (parsed.data.account_status === "suspended") {
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(parsed.data.user_id);
  }

  logAuditEvent(auth.user.id, `admin.user_${parsed.data.account_status}`, parsed.data.user_id);

  return NextResponse.json({
    message: `User account marked as ${parsed.data.account_status}.`,
  });
}
