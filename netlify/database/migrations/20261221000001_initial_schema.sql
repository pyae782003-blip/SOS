-- NEARLY Platform Initial Schema for Netlify Database (Managed PostgreSQL)
-- Auto-applied on Netlify deploy

CREATE TABLE IF NOT EXISTS users (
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
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  device_label TEXT NOT NULL DEFAULT 'Web Browser',
  ip_address TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_devices (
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
);

CREATE TABLE IF NOT EXISTS connections (
  id TEXT PRIMARY KEY,
  requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  connection_status TEXT NOT NULL CHECK (connection_status IN ('pending', 'active', 'rejected', 'disconnected')),
  sharing_status TEXT NOT NULL DEFAULT 'active' CHECK (sharing_status IN ('active', 'paused', 'stopped')),
  created_at TEXT NOT NULL,
  approved_at TEXT,
  disconnected_at TEXT
);

CREATE TABLE IF NOT EXISTS connection_permissions (
  id TEXT PRIMARY KEY,
  connection_id TEXT NOT NULL UNIQUE REFERENCES connections(id) ON DELETE CASCADE,
  can_view_location INTEGER NOT NULL DEFAULT 1,
  can_send_emergency INTEGER NOT NULL DEFAULT 1,
  can_view_location_history INTEGER NOT NULL DEFAULT 0,
  permission_updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pairing_requests (
  id TEXT PRIMARY KEY,
  requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invitation_code_hash TEXT NOT NULL UNIQUE,
  invitation_type TEXT NOT NULL CHECK (invitation_type IN ('qr', 'code')),
  expires_at TEXT NOT NULL,
  used_at TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'used', 'expired', 'revoked')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS blocked_users (
  id TEXT PRIMARY KEY,
  blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  UNIQUE(blocker_id, blocked_user_id)
);

CREATE TABLE IF NOT EXISTS locations (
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
);

CREATE TABLE IF NOT EXISTS emergency_events (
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
);

CREATE TABLE IF NOT EXISTS emergency_recipients (
  id TEXT PRIMARY KEY,
  emergency_event_id TEXT NOT NULL REFERENCES emergency_events(id) ON DELETE CASCADE,
  recipient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delivery_status TEXT NOT NULL DEFAULT 'delivered' CHECK (delivery_status IN ('sending', 'delivered', 'acknowledged', 'failed')),
  delivered_at TEXT,
  acknowledged_at TEXT
);

CREATE TABLE IF NOT EXISTS notification_logs (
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
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL DEFAULT 'free' CHECK (plan_id IN ('free', 'premium', 'family')),
  subscription_status TEXT NOT NULL DEFAULT 'active' CHECK (subscription_status IN ('active', 'cancelled', 'expired')),
  start_date TEXT NOT NULL,
  renewal_date TEXT,
  cancellation_date TEXT
);

CREATE TABLE IF NOT EXISTS payment_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subscription_id TEXT REFERENCES subscriptions(id) ON DELETE SET NULL,
  payment_provider TEXT NOT NULL DEFAULT 'demo_billing',
  transaction_reference TEXT NOT NULL,
  amount DOUBLE PRECISION NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  payment_status TEXT NOT NULL DEFAULT 'succeeded',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action_type TEXT NOT NULL,
  target_id TEXT,
  timestamp TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_locations_user_recorded ON locations(user_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_connections_users ON connections(requester_id, recipient_id, connection_status);
CREATE INDEX IF NOT EXISTS idx_emergency_sender ON emergency_events(sender_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notification_logs(user_id, sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);
