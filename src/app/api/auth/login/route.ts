import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { verifyPassword } from "@/lib/crypto";
import {
  attachSessionCookie,
  createSession,
  logAuditEvent,
  mapUserRow,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`login:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a moment." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid email and password are required." }, { status: 400 });
  }

  const db = getDb();
  const row = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(parsed.data.email) as
    | (Parameters<typeof mapUserRow>[0] & { password_hash: string })
    | undefined;

  if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  if (row.account_status === "suspended") {
    return NextResponse.json(
      { error: "This account has been suspended. Please contact support." },
      { status: 403 }
    );
  }

  if (row.account_status === "deleted") {
    return NextResponse.json({ error: "This account no longer exists." }, { status: 403 });
  }

  const userAgent = request.headers.get("user-agent") || "Web Browser";
  const { token } = await createSession(row.id, userAgent, ip);
  logAuditEvent(row.id, "auth.login", row.id, { email: row.email });

  const res = NextResponse.json({
    user: mapUserRow(row),
    message: "Signed in successfully.",
  });
  attachSessionCookie(res, token);
  return res;
}
