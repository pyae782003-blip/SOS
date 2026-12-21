import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, logAuditEvent } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { generateId } from "@/lib/crypto";

const planSchema = z.object({
  plan_id: z.enum(["free", "premium", "family"]),
});

const PLAN_PRICES: Record<"free" | "premium" | "family", number> = {
  free: 0,
  premium: 4.99,
  family: 9.99,
};

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const db = getDb();
  const subscription = db
    .prepare("SELECT * FROM subscriptions WHERE user_id = ?")
    .get(auth.user.id);
  const transactions = db
    .prepare("SELECT * FROM payment_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 20")
    .all(auth.user.id);

  return NextResponse.json({ subscription, transactions });
}

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const parsed = planSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid plan selected." }, { status: 400 });
  }

  const db = getDb();
  const now = new Date().toISOString();
  const renewal =
    parsed.data.plan_id === "free"
      ? null
      : new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString();

  const existing = db
    .prepare("SELECT id FROM subscriptions WHERE user_id = ?")
    .get(auth.user.id) as { id: string } | undefined;

  let subId = existing?.id;
  if (subId) {
    db.prepare(`
      UPDATE subscriptions
      SET plan_id = ?, subscription_status = 'active', start_date = ?, renewal_date = ?, cancellation_date = NULL
      WHERE id = ?
    `).run(parsed.data.plan_id, now, renewal, subId);
  } else {
    subId = generateId();
    db.prepare(`
      INSERT INTO subscriptions (id, user_id, plan_id, subscription_status, start_date, renewal_date)
      VALUES (?, ?, ?, 'active', ?, ?)
    `).run(subId, auth.user.id, parsed.data.plan_id, now, renewal);
  }

  const amount = PLAN_PRICES[parsed.data.plan_id];
  if (amount > 0) {
    db.prepare(`
      INSERT INTO payment_transactions (
        id, user_id, subscription_id, payment_provider, transaction_reference, amount, currency, payment_status, created_at
      ) VALUES (?, ?, ?, 'demo_billing', ?, ?, 'USD', 'succeeded', ?)
    `).run(generateId(), auth.user.id, subId, `TXN-${Date.now()}`, amount, now);
  }

  logAuditEvent(auth.user.id, "subscription.changed", subId, { plan_id: parsed.data.plan_id });

  const updated = db.prepare("SELECT * FROM subscriptions WHERE id = ?").get(subId);
  return NextResponse.json({
    subscription: updated,
    message: `Subscription updated to ${parsed.data.plan_id.toUpperCase()} plan.`,
  });
}
