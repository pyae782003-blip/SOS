import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { generateId, hashPassword } from "./crypto";

type SqlValue = string | number | null | boolean;

interface PoolLike {
  query: (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
}

const globalForDb = globalThis as unknown as {
  __nearlySqlite?: DatabaseSync;
  __nearlyPgPool?: PoolLike;
  __nearlyInitPromise?: Promise<void>;
};

export function getPostgresUrl(): string | null {
  const direct =
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.NEON_DATABASE_URL ||
    process.env.NETLIFY_DB_URL;
  if (direct) return direct;

  // Also detect custom-prefixed Vercel Storage / Neon env vars (e.g. STORAGE_DATABASE_URL, SOS_POSTGRES_URL)
  for (const [key, val] of Object.entries(process.env)) {
    if (
      val &&
      (key.endsWith("_DATABASE_URL") || key.endsWith("_POSTGRES_URL") || key.endsWith("_DB_URL")) &&
      (val.startsWith("postgres://") || val.startsWith("postgresql://"))
    ) {
      return val;
    }
  }
  return null;
}

export function isPostgresMode(): boolean {
  return Boolean(getPostgresUrl());
}

function getSqlitePath(): string {
  if (process.env.NEARLY_DB_PATH) {
    return path.isAbsolute(process.env.NEARLY_DB_PATH)
      ? process.env.NEARLY_DB_PATH
      : path.join(process.cwd(), process.env.NEARLY_DB_PATH);
  }
  const isServerless = Boolean(
    process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL
  );
  if (isServerless) {
    return path.join(os.tmpdir(), "nearly.db");
  }
  return path.join(process.cwd(), "data", "nearly.db");
}

function toPgSql(sql: string): string {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone_number TEXT,
    password_hash TEXT NOT NULL,
    preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'my')),
    profile_image TEXT,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended', 'deleted')),
    is_sharing_location INTEGER NOT NULL DEFAULT 1,
    location_history_enabled INTEGER NOT NULL DEFAULT 0,
    location_retention_days INTEGER NOT NULL DEFAULT 7,
    alarm_sound_enabled INTEGER NOT NULL DEFAULT 1,
    push_notifications_enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    device_label TEXT NOT NULL DEFAULT 'Web Browser',
    ip_address TEXT,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS user_devices (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    device_name TEXT NOT NULL,
    platform TEXT NOT NULL CHECK (platform IN ('web', 'android', 'ios')),
    device_identifier TEXT NOT NULL,
    push_token_reference TEXT,
    notification_permission TEXT NOT NULL DEFAULT 'default',
    location_permission TEXT NOT NULL DEFAULT 'prompt',
    last_active_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(user_id, device_identifier)
  )`,
  `CREATE TABLE IF NOT EXISTS connections (
    id TEXT PRIMARY KEY,
    requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    connection_status TEXT NOT NULL CHECK (connection_status IN ('pending', 'active', 'rejected', 'disconnected')),
    sharing_status TEXT NOT NULL DEFAULT 'active' CHECK (sharing_status IN ('active', 'paused', 'stopped')),
    created_at TEXT NOT NULL,
    approved_at TEXT,
    disconnected_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS connection_permissions (
    id TEXT PRIMARY KEY,
    connection_id TEXT NOT NULL UNIQUE REFERENCES connections(id) ON DELETE CASCADE,
    can_view_location INTEGER NOT NULL DEFAULT 1,
    can_send_emergency INTEGER NOT NULL DEFAULT 1,
    can_view_location_history INTEGER NOT NULL DEFAULT 0,
    permission_updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS pairing_requests (
    id TEXT PRIMARY KEY,
    requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    invitation_code_hash TEXT NOT NULL UNIQUE,
    invitation_type TEXT NOT NULL CHECK (invitation_type IN ('qr', 'code')),
    expires_at TEXT NOT NULL,
    used_at TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'used', 'expired', 'revoked')),
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS blocked_users (
    id TEXT PRIMARY KEY,
    blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    blocked_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    UNIQUE(blocker_id, blocked_user_id)
  )`,
  `CREATE TABLE IF NOT EXISTS locations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    accuracy DOUBLE PRECISION,
    speed DOUBLE PRECISION,
    heading DOUBLE PRECISION,
    place_label TEXT,
    country TEXT,
    city TEXT,
    recorded_at TEXT NOT NULL,
    received_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS emergency_events (
    id TEXT PRIMARY KEY,
    sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    emergency_type TEXT NOT NULL DEFAULT 'sos',
    message TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    place_label TEXT,
    location_timestamp TEXT,
    event_status TEXT NOT NULL CHECK (event_status IN ('triggered', 'sending', 'delivered', 'acknowledged', 'resolved', 'cancelled', 'delivery_failed')),
    created_at TEXT NOT NULL,
    cancelled_at TEXT,
    resolved_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS emergency_recipients (
    id TEXT PRIMARY KEY,
    emergency_event_id TEXT NOT NULL REFERENCES emergency_events(id) ON DELETE CASCADE,
    recipient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    delivery_status TEXT NOT NULL DEFAULT 'delivered' CHECK (delivery_status IN ('sending', 'delivered', 'acknowledged', 'failed')),
    delivered_at TEXT,
    acknowledged_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS notification_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    notification_type TEXT NOT NULL,
    title_en TEXT NOT NULL,
    title_my TEXT NOT NULL,
    body_en TEXT NOT NULL,
    body_my TEXT NOT NULL,
    delivery_channel TEXT NOT NULL DEFAULT 'in_app',
    delivery_status TEXT NOT NULL DEFAULT 'delivered',
    metadata_json TEXT NOT NULL DEFAULT '{}',
    sent_at TEXT NOT NULL,
    received_at TEXT,
    acknowledged_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS subscriptions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    plan_id TEXT NOT NULL DEFAULT 'free' CHECK (plan_id IN ('free', 'premium', 'family')),
    subscription_status TEXT NOT NULL DEFAULT 'active' CHECK (subscription_status IN ('active', 'cancelled', 'expired')),
    start_date TEXT NOT NULL,
    renewal_date TEXT,
    cancellation_date TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS payment_transactions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subscription_id TEXT REFERENCES subscriptions(id) ON DELETE SET NULL,
    payment_provider TEXT NOT NULL DEFAULT 'demo_billing',
    transaction_reference TEXT NOT NULL,
    amount DOUBLE PRECISION NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    payment_status TEXT NOT NULL DEFAULT 'succeeded',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    action_type TEXT NOT NULL,
    target_id TEXT,
    timestamp TEXT NOT NULL,
    metadata_json TEXT NOT NULL DEFAULT '{}'
  )`,
  `CREATE INDEX IF NOT EXISTS idx_locations_user_recorded ON locations(user_id, recorded_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_connections_users ON connections(requester_id, recipient_id, connection_status)`,
  `CREATE INDEX IF NOT EXISTS idx_emergency_sender ON emergency_events(sender_id, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_notifications_user ON notification_logs(user_id, sent_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash)`,
];

async function getPgPool(): Promise<PoolLike> {
  if (!globalForDb.__nearlyPgPool) {
    const connStr = getPostgresUrl();
    if (!connStr) {
      throw new Error("PostgreSQL connection string is not configured.");
    }
    const isLocalHost =
      connStr.includes("localhost") ||
      connStr.includes("127.0.0.1") ||
      connStr.includes("sslmode=disable");
    const { Pool } = await import("pg");
    globalForDb.__nearlyPgPool = new Pool({
      connectionString: connStr,
      max: 5,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
      ssl: isLocalHost ? undefined : { rejectUnauthorized: false },
    }) as unknown as PoolLike;
  }
  return globalForDb.__nearlyPgPool;
}

async function getSqlite(): Promise<DatabaseSync> {
  if (!globalForDb.__nearlySqlite) {
    const dbPath = getSqlitePath();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const { DatabaseSync } = await import("node:sqlite");
    const db = new DatabaseSync(dbPath);
    db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
    globalForDb.__nearlySqlite = db;
  }
  return globalForDb.__nearlySqlite;
}

async function rawRun(sql: string, params: SqlValue[] = []): Promise<void> {
  if (isPostgresMode()) {
    const pool = await getPgPool();
    await pool.query(toPgSql(sql), params);
    return;
  }
  const sqlite = await getSqlite();
  sqlite.prepare(sql).run(...(params as (string | number | null)[]));
}

async function rawGet<T>(sql: string, params: SqlValue[] = []): Promise<T | undefined> {
  if (isPostgresMode()) {
    const pool = await getPgPool();
    const res = await pool.query(toPgSql(sql), params);
    return res.rows[0] as T | undefined;
  }
  const sqlite = await getSqlite();
  return sqlite.prepare(sql).get(...(params as (string | number | null)[])) as T | undefined;
}

async function seedDemoDataIfEmpty(): Promise<void> {
  const existing = await rawGet<{ count: number | string }>("SELECT COUNT(*) as count FROM users");
  if (existing && Number(existing.count) > 0) return;

  const now = new Date().toISOString();
  const twoMinsAgo = new Date(Date.now() - 45_000).toISOString();
  const tenMinsAgo = new Date(Date.now() - 10 * 60_000).toISOString();
  const oneMonthLater = new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString();

  const aungId = "user-aung-bkk";
  const mayId = "user-may-ygn";
  const adminId = "user-admin-root";
  const connId = "conn-aung-may";

  const insertUserSql = `
    INSERT INTO users (
      id, full_name, email, phone_number, password_hash, preferred_language,
      role, account_status, is_sharing_location, location_history_enabled,
      location_retention_days, alarm_sound_enabled, push_notifications_enabled,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, 7, 1, 1, ?, ?)
    ON CONFLICT (id) DO NOTHING
  `;

  await rawRun(insertUserSql, [
    aungId,
    "Ko Aung (ကိုအောင်)",
    "aung@nearly.app",
    "+66 81 234 5678",
    hashPassword("Nearly123!"),
    "my",
    "user",
    1,
    1,
    now,
    now,
  ]);

  await rawRun(insertUserSql, [
    mayId,
    "May Thu (မေသူ)",
    "may@nearly.app",
    "+95 9 4210 9876",
    hashPassword("Nearly123!"),
    "en",
    "user",
    1,
    1,
    now,
    now,
  ]);

  await rawRun(insertUserSql, [
    adminId,
    "NEARLY Operations Admin",
    "admin@nearly.app",
    "+66 2 000 0000",
    hashPassword("Admin123!"),
    "en",
    "admin",
    0,
    0,
    now,
    now,
  ]);

  await rawRun(
    `INSERT INTO connections (
      id, requester_id, recipient_id, connection_status, sharing_status, created_at, approved_at
    ) VALUES (?, ?, ?, 'active', 'active', ?, ?) ON CONFLICT (id) DO NOTHING`,
    [connId, aungId, mayId, tenMinsAgo, tenMinsAgo]
  );

  await rawRun(
    `INSERT INTO connection_permissions (
      id, connection_id, can_view_location, can_send_emergency, can_view_location_history, permission_updated_at
    ) VALUES (?, ?, 1, 1, 1, ?) ON CONFLICT (connection_id) DO NOTHING`,
    [generateId(), connId, tenMinsAgo]
  );

  const insertLocSql = `
    INSERT INTO locations (
      id, user_id, latitude, longitude, accuracy, speed, heading,
      place_label, country, city, recorded_at, received_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  await rawRun(insertLocSql, [
    generateId(),
    aungId,
    13.7466,
    100.5347,
    14,
    1.2,
    85,
    "Bangkok, Thailand",
    "Thailand",
    "Bangkok",
    tenMinsAgo,
    tenMinsAgo,
  ]);
  await rawRun(insertLocSql, [
    generateId(),
    aungId,
    13.7563,
    100.5018,
    11,
    0.8,
    92,
    "Bangkok, Thailand",
    "Thailand",
    "Bangkok",
    twoMinsAgo,
    twoMinsAgo,
  ]);
  await rawRun(insertLocSql, [
    generateId(),
    mayId,
    16.8409,
    96.1735,
    16,
    0.0,
    0,
    "Yangon, Myanmar",
    "Myanmar",
    "Yangon",
    twoMinsAgo,
    twoMinsAgo,
  ]);

  const aungSubId = "sub-aung-demo";
  const insertSubSql = `
    INSERT INTO subscriptions (id, user_id, plan_id, subscription_status, start_date, renewal_date)
    VALUES (?, ?, ?, 'active', ?, ?)
    ON CONFLICT (user_id) DO NOTHING
  `;
  await rawRun(insertSubSql, [aungSubId, aungId, "premium", now, oneMonthLater]);
  await rawRun(insertSubSql, ["sub-may-demo", mayId, "free", now, null]);
  await rawRun(insertSubSql, ["sub-admin-demo", adminId, "family", now, oneMonthLater]);

  await rawRun(
    `INSERT INTO payment_transactions (
      id, user_id, subscription_id, payment_provider, transaction_reference, amount, currency, payment_status, created_at
    ) VALUES (?, ?, ?, 'demo_billing', 'TXN-DEMO-001', 4.99, 'USD', 'succeeded', ?)
    ON CONFLICT (id) DO NOTHING`,
    ["txn-demo-001", aungId, aungSubId, now]
  );

  const insertNotifSql = `
    INSERT INTO notification_logs (
      id, user_id, notification_type, title_en, title_my, body_en, body_my,
      delivery_channel, delivery_status, metadata_json, sent_at, received_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'in_app', 'delivered', '{}', ?, ?)
  `;

  await rawRun(insertNotifSql, [
    generateId(),
    aungId,
    "connection_approved",
    "Connected with May Thu (မေသူ)",
    "May Thu (မေသူ) နှင့် ချိတ်ဆက်ပြီးပါပြီ",
    "Live location sharing and Emergency SOS are now active between Bangkok and Yangon.",
    "ဘန်ကောက်နှင့် ရန်ကုန်အကြား လက်ရှိတည်နေရာမျှဝေမှုနှင့် အရေးပေါ် SOS စတင်အသုံးပြုနိုင်ပါပြီ။",
    tenMinsAgo,
    tenMinsAgo,
  ]);

  await rawRun(insertNotifSql, [
    generateId(),
    mayId,
    "connection_approved",
    "Connected with Ko Aung (ကိုအောင်)",
    "Ko Aung (ကိုအောင်) နှင့် ချိတ်ဆက်ပြီးပါပြီ",
    "You can now view Ko Aung's authorized live location on the global map.",
    "Ko Aung ၏ ခွင့်ပြုထားသော လက်ရှိတည်နေရာကို ကမ္ဘာ့မြေပုံပေါ်တွင် ကြည့်ရှုနိုင်ပါပြီ။",
    tenMinsAgo,
    tenMinsAgo,
  ]);

  await rawRun(
    `INSERT INTO audit_logs (id, actor_user_id, action_type, target_id, timestamp, metadata_json)
     VALUES (?, ?, 'system.seeded', ?, ?, ?)`,
    [
      generateId(),
      adminId,
      connId,
      now,
      JSON.stringify({ note: "Initial NEARLY demo dataset created", engine: isPostgresMode() ? "netlify-db-postgres" : "local-sqlite" }),
    ]
  );
}

async function ensureReady(): Promise<void> {
  if (!globalForDb.__nearlyInitPromise) {
    globalForDb.__nearlyInitPromise = (async () => {
      for (const stmt of SCHEMA_STATEMENTS) {
        await rawRun(stmt);
      }
      await seedDemoDataIfEmpty();
    })().catch((err) => {
      globalForDb.__nearlyInitPromise = undefined;
      throw err;
    });
  }
  await globalForDb.__nearlyInitPromise;
}

export async function dbAll<T = Record<string, unknown>>(
  sql: string,
  params: SqlValue[] = []
): Promise<T[]> {
  await ensureReady();
  if (isPostgresMode()) {
    const pool = await getPgPool();
    const res = await pool.query(toPgSql(sql), params);
    return res.rows as unknown as T[];
  }
  const sqlite = await getSqlite();
  return sqlite.prepare(sql).all(...(params as (string | number | null)[])) as unknown as T[];
}

export async function dbGet<T = Record<string, unknown>>(
  sql: string,
  params: SqlValue[] = []
): Promise<T | undefined> {
  await ensureReady();
  return rawGet<T>(sql, params);
}

export async function dbRun(sql: string, params: SqlValue[] = []): Promise<void> {
  await ensureReady();
  await rawRun(sql, params);
}
