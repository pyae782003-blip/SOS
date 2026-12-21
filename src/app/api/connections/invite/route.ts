import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { z } from "zod";
import { requireUser, logAuditEvent } from "@/lib/auth";
import { dbGet, dbRun } from "@/lib/db";
import { generateId, generateInviteCode, sha256 } from "@/lib/crypto";
import { checkRateLimit } from "@/lib/rate-limit";

const inviteSchema = z.object({
  invitation_type: z.enum(["qr", "code"]).optional().default("qr"),
  ttl_minutes: z.number().int().min(5).max(60).optional().default(15),
});

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const rl = checkRateLimit(`invite:${auth.user.id}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many invite requests. Please wait a moment." },
      { status: 429 }
    );
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = inviteSchema.safeParse(body);
  const invitationType = parsed.success ? parsed.data.invitation_type : "qr";
  const ttlMinutes = parsed.success ? parsed.data.ttl_minutes : 15;

  const sub = await dbGet<{ plan_id: string }>(
    "SELECT plan_id FROM subscriptions WHERE user_id = ?",
    [auth.user.id]
  );
  const plan = sub?.plan_id ?? "free";
  const limit = plan === "family" ? 10 : plan === "premium" ? 5 : 2;
  const activeCountRow = await dbGet<{ cnt: number | string }>(
    `SELECT COUNT(*) as cnt FROM connections
     WHERE (requester_id = ? OR recipient_id = ?) AND connection_status = 'active'`,
    [auth.user.id, auth.user.id]
  );

  if (Number(activeCountRow?.cnt || 0) >= limit) {
    return NextResponse.json(
      {
        error: `Your ${plan} plan supports up to ${limit} active connections. Upgrade in Settings for more.`,
      },
      { status: 403 }
    );
  }

  const rawCode = generateInviteCode();
  const codeHash = sha256(rawCode.toUpperCase());
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMinutes * 60_000).toISOString();
  const requestId = generateId();

  await dbRun(
    `UPDATE pairing_requests SET status = 'revoked' WHERE requester_id = ? AND status = 'active'`,
    [auth.user.id]
  );

  await dbRun(
    `INSERT INTO pairing_requests (
      id, requester_id, invitation_code_hash, invitation_type, expires_at, status, created_at
    ) VALUES (?, ?, ?, ?, ?, 'active', ?)`,
    [requestId, auth.user.id, codeHash, invitationType, expiresAt, now.toISOString()]
  );

  const origin = request.nextUrl.origin || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const pairingPayload = `${origin}/connections?pair=${encodeURIComponent(rawCode)}`;
  const qrDataUrl = await QRCode.toDataURL(pairingPayload, {
    width: 240,
    margin: 2,
    color: { dark: "#0f172a", light: "#ffffff" },
  });

  await logAuditEvent(auth.user.id, "pairing.invite_created", requestId, {
    invitationType,
    expiresAt,
  });

  return NextResponse.json({
    id: requestId,
    code: rawCode,
    qr_data_url: qrDataUrl,
    pairing_url: pairingPayload,
    expires_at: expiresAt,
    single_use: true,
  });
}
