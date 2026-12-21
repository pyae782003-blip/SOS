import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, logAuditEvent } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { generateId, sha256 } from "@/lib/crypto";
import { createNotification } from "@/lib/queries";
import { publishUserEvent } from "@/lib/realtime";
import { checkRateLimit } from "@/lib/rate-limit";

const pairSchema = z.object({
  invitation_code: z.string().trim().min(4).max(32),
});

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const rl = checkRateLimit(`pair:${auth.user.id}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many pairing attempts." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = pairSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please enter a valid invitation code." }, { status: 400 });
  }

  const normalizedCode = parsed.data.invitation_code.trim().toUpperCase();
  const codeHash = sha256(normalizedCode);
  const db = getDb();

  const invite = db
    .prepare("SELECT * FROM pairing_requests WHERE invitation_code_hash = ?")
    .get(codeHash) as
    | {
        id: string;
        requester_id: string;
        expires_at: string;
        used_at: string | null;
        status: string;
      }
    | undefined;

  if (!invite) {
    return NextResponse.json({ error: "Invalid invitation code." }, { status: 404 });
  }

  if (invite.status !== "active" || invite.used_at) {
    return NextResponse.json(
      { error: "This invitation code has already been used or revoked." },
      { status: 410 }
    );
  }

  if (Date.parse(invite.expires_at) < Date.now()) {
    db.prepare("UPDATE pairing_requests SET status = 'expired' WHERE id = ?").run(invite.id);
    return NextResponse.json(
      { error: "This invitation code has expired. Please request a new one." },
      { status: 410 }
    );
  }

  if (invite.requester_id === auth.user.id) {
    return NextResponse.json(
      { error: "You cannot pair with your own account." },
      { status: 400 }
    );
  }

  // Check block list in either direction
  const blocked = db
    .prepare(`
      SELECT id FROM blocked_users
      WHERE (blocker_id = ? AND blocked_user_id = ?)
         OR (blocker_id = ? AND blocked_user_id = ?)
    `)
    .get(auth.user.id, invite.requester_id, invite.requester_id, auth.user.id);

  if (blocked) {
    return NextResponse.json(
      { error: "Connection cannot be created due to privacy block settings." },
      { status: 403 }
    );
  }

  // Check if active or pending connection already exists
  const existing = db
    .prepare(`
      SELECT id, connection_status FROM connections
      WHERE ((requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?))
        AND connection_status IN ('pending', 'active')
    `)
    .get(auth.user.id, invite.requester_id, invite.requester_id, auth.user.id) as
    | { id: string; connection_status: string }
    | undefined;

  if (existing) {
    return NextResponse.json(
      { error: `A ${existing.connection_status} connection already exists between these accounts.` },
      { status: 409 }
    );
  }

  const now = new Date().toISOString();
  const connectionId = generateId();

  // Mark invite single-use consumed
  db.prepare(`
    UPDATE pairing_requests SET status = 'used', used_at = ? WHERE id = ?
  `).run(now, invite.id);

  // Create pending connection where invite creator (recipient_id) must confirm mutual consent
  db.prepare(`
    INSERT INTO connections (
      id, requester_id, recipient_id, connection_status, sharing_status, created_at
    ) VALUES (?, ?, ?, 'pending', 'active', ?)
  `).run(connectionId, auth.user.id, invite.requester_id, now);

  db.prepare(`
    INSERT INTO connection_permissions (
      id, connection_id, can_view_location, can_send_emergency, can_view_location_history, permission_updated_at
    ) VALUES (?, ?, 1, 1, 0, ?)
  `).run(generateId(), connectionId, now);

  createNotification({
    userId: invite.requester_id,
    type: "connection_request",
    titleEn: `New Connection Request from ${auth.user.full_name}`,
    titleMy: `${auth.user.full_name} ထံမှ ချိတ်ဆက်မှုတောင်းဆိုချက်`,
    bodyEn: `${auth.user.full_name} redeemed your invitation code. Review and approve to enable live location and SOS sharing.`,
    bodyMy: `${auth.user.full_name} သည် သင်၏ဖိတ်ကြားကုဒ်ကို အသုံးပြုထားပါသည်။ တည်နေရာမျှဝေရန် စစ်ဆေးအတည်ပြုပါ။`,
    metadata: { connection_id: connectionId, requester_id: auth.user.id },
  });

  publishUserEvent(invite.requester_id, "connection_request", {
    connection_id: connectionId,
    requester_name: auth.user.full_name,
  });

  logAuditEvent(auth.user.id, "pairing.redeemed", connectionId, {
    target_user_id: invite.requester_id,
  });

  return NextResponse.json(
    {
      connection_id: connectionId,
      status: "pending",
      message: "Pairing request sent. Waiting for final consent confirmation.",
    },
    { status: 201 }
  );
}
