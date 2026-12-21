import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

const langSchema = z.object({
  preferred_language: z.enum(["en", "my"]),
});

export async function PUT(request: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const parsed = langSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Language must be 'en' or 'my'." }, { status: 400 });
  }

  const db = getDb();
  db.prepare("UPDATE users SET preferred_language = ?, updated_at = ? WHERE id = ?").run(
    parsed.data.preferred_language,
    new Date().toISOString(),
    auth.user.id
  );

  return NextResponse.json({
    preferred_language: parsed.data.preferred_language,
    message: "Language preference saved.",
  });
}
