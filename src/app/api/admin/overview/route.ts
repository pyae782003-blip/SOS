import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const db = getDb();

  const totalUsers = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE account_status != 'deleted'").get() as {
      c: number;
    }
  ).c;
  const activeUsers = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE account_status = 'active'").get() as {
      c: number;
    }
  ).c;
  const activeConnections = (
    db
      .prepare("SELECT COUNT(*) as c FROM connections WHERE connection_status = 'active'")
      .get() as { c: number }
  ).c;
  const activeSharingSessions = (
    db
      .prepare(
        "SELECT COUNT(*) as c FROM users WHERE account_status = 'active' AND is_sharing_location = 1"
      )
      .get() as { c: number }
  ).c;
  const totalEmergencies = (
    db.prepare("SELECT COUNT(*) as c FROM emergency_events").get() as { c: number }
  ).c;
  const deliveredNotifications = (
    db
      .prepare(
        "SELECT COUNT(*) as c FROM notification_logs WHERE delivery_status IN ('delivered', 'acknowledged')"
      )
      .get() as { c: number }
  ).c;
  const failedNotifications = (
    db
      .prepare("SELECT COUNT(*) as c FROM notification_logs WHERE delivery_status = 'failed'")
      .get() as { c: number }
  ).c;
  const revenueRow = db
    .prepare(
      "SELECT COALESCE(SUM(amount), 0) as total FROM payment_transactions WHERE payment_status = 'succeeded'"
    )
    .get() as { total: number };

  const planBreakdown = db
    .prepare("SELECT plan_id, COUNT(*) as count FROM subscriptions GROUP BY plan_id")
    .all();

  // Privacy-first: Admin sees SOS delivery telemetry & statuses ONLY — never unrestricted live user GPS coordinates
  const recentEmergencies = db
    .prepare(`
      SELECT
        e.id,
        e.emergency_type,
        e.event_status,
        e.created_at,
        e.cancelled_at,
        e.resolved_at,
        (SELECT COUNT(*) FROM emergency_recipients er WHERE er.emergency_event_id = e.id) AS recipient_count,
        (SELECT COUNT(*) FROM emergency_recipients er WHERE er.emergency_event_id = e.id AND er.delivery_status = 'acknowledged') AS acknowledged_count
      FROM emergency_events e
      ORDER BY e.created_at DESC
      LIMIT 15
    `)
    .all();

  const auditLogs = db
    .prepare(`
      SELECT a.id, a.action_type, a.target_id, a.timestamp, a.metadata_json, u.email as actor_email
      FROM audit_logs a
      LEFT JOIN users u ON u.id = a.actor_user_id
      ORDER BY a.timestamp DESC
      LIMIT 25
    `)
    .all();

  return NextResponse.json({
    metrics: {
      total_users: totalUsers,
      active_users: activeUsers,
      active_connections: activeConnections,
      active_sharing_sessions: activeSharingSessions,
      total_emergencies: totalEmergencies,
      delivered_notifications: deliveredNotifications,
      failed_notifications: failedNotifications,
      total_revenue_usd: Number(revenueRow.total || 0),
    },
    plan_breakdown: planBreakdown,
    recent_emergencies: recentEmergencies,
    audit_logs: auditLogs,
    privacy_notice:
      "Per SRS Section 15.2, administrators cannot inspect users' live GPS coordinates; only system-level delivery telemetry and audited actions are shown.",
  });
}
