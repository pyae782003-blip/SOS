import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbAll, dbGet, isPostgresMode } from "@/lib/db";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const [
    totalUsersRow,
    activeUsersRow,
    activeConnectionsRow,
    activeSharingRow,
    totalEmergenciesRow,
    deliveredNotifRow,
    failedNotifRow,
    revenueRow,
    planBreakdown,
    recentEmergencies,
    auditLogs,
  ] = await Promise.all([
    dbGet<{ c: number | string }>("SELECT COUNT(*) as c FROM users WHERE account_status != 'deleted'"),
    dbGet<{ c: number | string }>("SELECT COUNT(*) as c FROM users WHERE account_status = 'active'"),
    dbGet<{ c: number | string }>("SELECT COUNT(*) as c FROM connections WHERE connection_status = 'active'"),
    dbGet<{ c: number | string }>("SELECT COUNT(*) as c FROM users WHERE account_status = 'active' AND is_sharing_location = 1"),
    dbGet<{ c: number | string }>("SELECT COUNT(*) as c FROM emergency_events"),
    dbGet<{ c: number | string }>("SELECT COUNT(*) as c FROM notification_logs WHERE delivery_status IN ('delivered', 'acknowledged')"),
    dbGet<{ c: number | string }>("SELECT COUNT(*) as c FROM notification_logs WHERE delivery_status = 'failed'"),
    dbGet<{ total: number | string }>("SELECT COALESCE(SUM(amount), 0) as total FROM payment_transactions WHERE payment_status = 'succeeded'"),
    dbAll("SELECT plan_id, COUNT(*) as count FROM subscriptions GROUP BY plan_id"),
    dbAll(
      `SELECT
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
       LIMIT 15`
    ),
    dbAll(
      `SELECT a.id, a.action_type, a.target_id, a.timestamp, a.metadata_json, u.email as actor_email
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_user_id
       ORDER BY a.timestamp DESC
       LIMIT 25`
    ),
  ]);

  return NextResponse.json({
    metrics: {
      total_users: Number(totalUsersRow?.c || 0),
      active_users: Number(activeUsersRow?.c || 0),
      active_connections: Number(activeConnectionsRow?.c || 0),
      active_sharing_sessions: Number(activeSharingRow?.c || 0),
      total_emergencies: Number(totalEmergenciesRow?.c || 0),
      delivered_notifications: Number(deliveredNotifRow?.c || 0),
      failed_notifications: Number(failedNotifRow?.c || 0),
      total_revenue_usd: Number(revenueRow?.total || 0),
    },
    database_engine: isPostgresMode() ? "Netlify Database (PostgreSQL)" : "Local SQLite",
    plan_breakdown: planBreakdown,
    recent_emergencies: recentEmergencies,
    audit_logs: auditLogs,
    privacy_notice:
      "Per SRS Section 15.2, administrators cannot inspect users' live GPS coordinates; only system-level delivery telemetry and audited actions are shown.",
  });
}
