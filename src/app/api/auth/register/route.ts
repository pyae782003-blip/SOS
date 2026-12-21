import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { generateId, hashPassword } from "@/lib/crypto";
import {
  attachSessionCookie,
  createSession,
  logAuditEvent,
  mapUserRow,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

const registerSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  phone_number: z.string().trim().max(30).optional().nullable(),
  password: z.string().min(8).max(128),
  preferred_language: z.enum(["en", "my"]).optional().default("en"),
  accepted_terms: z.boolean().optional().default(true),
});

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`register:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again shortly." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (!data.accepted_terms) {
    return NextResponse.json(
      { error: "You must accept the Privacy Policy and Terms of Service." },
      { status: 400 }
    );
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(data.email) as { id: string } | undefined;

  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists." },
      { status: 409 }
    );
  }

  const userId = generateId();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO users (
      id, full_name, email, phone_number, password_hash, preferred_language,
      role, account_status, is_sharing_location, location_history_enabled,
      location_retention_days, alarm_sound_enabled, push_notifications_enabled,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'user', 'active', 1, 0, 7, 1, 1, ?, ?)
  `).run(
    userId,
    data.full_name,
    data.email,
    data.phone_number || null,
    hashPassword(data.password),
    data.preferred_language,
    now,
    now
  );

  // Default Free plan subscription
  db.prepare(`
    INSERT INTO subscriptions (id, user_id, plan_id, subscription_status, start_date)
    VALUES (?, ?, 'free', 'active', ?)
  `).run(generateId(), userId, now);

  const userAgent = request.headers.get("user-agent") || "Web Browser";
  const { token } = await createSession(userId, userAgent, ip);
  logAuditEvent(userId, "auth.register", userId, { email: data.email });

  const createdRow = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(userId) as unknown as Parameters<typeof mapUserRow>[0];

  const res = NextResponse.json(
    { user: mapUserRow(createdRow), message: "Account created successfully." },
    { status: 201 }
  );
  attachSessionCookie(res, token);
  return res;
}
