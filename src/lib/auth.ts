import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb } from "./db";
import { generateId, generateSessionToken, sha256 } from "./crypto";
import type { PublicUser } from "./types";

export const SESSION_COOKIE_NAME = "nearly_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

interface DbUserRow {
  id: string;
  full_name: string;
  email: string;
  phone_number: string | null;
  preferred_language: "en" | "my";
  profile_image: string | null;
  role: "user" | "admin";
  account_status: "active" | "suspended" | "deleted";
  is_sharing_location: number;
  location_history_enabled: number;
  location_retention_days: number;
  alarm_sound_enabled: number;
  push_notifications_enabled: number;
  created_at: string;
  updated_at: string;
}

export function mapUserRow(row: DbUserRow): PublicUser {
  return {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    phone_number: row.phone_number,
    preferred_language: row.preferred_language,
    profile_image: row.profile_image,
    role: row.role,
    account_status: row.account_status,
    is_sharing_location: Boolean(row.is_sharing_location),
    location_history_enabled: Boolean(row.location_history_enabled),
    location_retention_days: row.location_retention_days,
    alarm_sound_enabled: Boolean(row.alarm_sound_enabled),
    push_notifications_enabled: Boolean(row.push_notifications_enabled),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function createSession(
  userId: string,
  deviceLabel = "Web Browser",
  ipAddress: string | null = null
): Promise<{ token: string; expiresAt: string; sessionId: string }> {
  const db = getDb();
  const token = generateSessionToken();
  const tokenHash = sha256(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  const sessionId = generateId();

  db.prepare(`
    INSERT INTO sessions (id, user_id, token_hash, device_label, ip_address, expires_at, created_at, last_seen_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    sessionId,
    userId,
    tokenHash,
    deviceLabel.slice(0, 120),
    ipAddress,
    expiresAt,
    now.toISOString(),
    now.toISOString()
  );

  return { token, expiresAt, sessionId };
}

export function attachSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const db = getDb();
  const tokenHash = sha256(token);
  const row = db
    .prepare(`
      SELECT u.*, s.id as session_id, s.expires_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
    `)
    .get(tokenHash) as (DbUserRow & { session_id: string; expires_at: string }) | undefined;

  if (!row) return null;
  if (Date.parse(row.expires_at) < Date.now() || row.account_status !== "active") {
    db.prepare("DELETE FROM sessions WHERE id = ?").run(row.session_id);
    return null;
  }

  db.prepare("UPDATE sessions SET last_seen_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    row.session_id
  );

  return mapUserRow(row);
}

export async function requireUser(): Promise<
  { user: PublicUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: NextResponse.json({ error: "Unauthorized. Please sign in." }, { status: 401 }),
    };
  }
  return { user };
}

export async function requireAdmin(): Promise<
  { user: PublicUser; error?: never } | { user?: never; error: NextResponse }
> {
  const auth = await requireUser();
  if (auth.error) return auth;
  if (auth.user.role !== "admin") {
    return {
      error: NextResponse.json({ error: "Forbidden. Administrator access required." }, { status: 403 }),
    };
  }
  return { user: auth.user };
}

export function logAuditEvent(
  actorUserId: string | null,
  actionType: string,
  targetId: string | null = null,
  metadata: Record<string, unknown> = {}
): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO audit_logs (id, actor_user_id, action_type, target_id, timestamp, metadata_json)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    generateId(),
    actorUserId,
    actionType,
    targetId,
    new Date().toISOString(),
    JSON.stringify(metadata)
  );
}
