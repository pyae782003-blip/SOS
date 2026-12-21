-- ============================================================================
-- NEARLY: Global Personal Safety & Live Location Sharing Platform
-- Supabase / PostgreSQL Initial Schema & Row Level Security (RLS) Migration
-- Mirrors SRS Section 18 (Database Design) & Section 20 (Security & Privacy)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 18.1 users (linked to Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone_number TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'my')),
  profile_image TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended', 'deleted')),
  is_sharing_location BOOLEAN NOT NULL DEFAULT TRUE,
  location_history_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  location_retention_days INTEGER NOT NULL DEFAULT 7 CHECK (location_retention_days BETWEEN 1 AND 90),
  alarm_sound_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  push_notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18.2 user_devices
CREATE TABLE IF NOT EXISTS public.user_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  device_name TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('web', 'android', 'ios')),
  device_identifier TEXT NOT NULL,
  push_token_reference TEXT,
  notification_permission TEXT NOT NULL DEFAULT 'default',
  location_permission TEXT NOT NULL DEFAULT 'prompt',
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, device_identifier)
);

-- 18.3 connections
CREATE TABLE IF NOT EXISTS public.connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  connection_status TEXT NOT NULL CHECK (connection_status IN ('pending', 'active', 'rejected', 'disconnected')),
  sharing_status TEXT NOT NULL DEFAULT 'active' CHECK (sharing_status IN ('active', 'paused', 'stopped')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_at TIMESTAMPTZ,
  disconnected_at TIMESTAMPTZ,
  CHECK (requester_id <> recipient_id)
);

-- 18.4 connection_permissions
CREATE TABLE IF NOT EXISTS public.connection_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id UUID NOT NULL UNIQUE REFERENCES public.connections(id) ON DELETE CASCADE,
  can_view_location BOOLEAN NOT NULL DEFAULT TRUE,
  can_send_emergency BOOLEAN NOT NULL DEFAULT TRUE,
  can_view_location_history BOOLEAN NOT NULL DEFAULT FALSE,
  permission_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18.5 pairing_requests
CREATE TABLE IF NOT EXISTS public.pairing_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  invitation_code_hash TEXT NOT NULL UNIQUE,
  invitation_type TEXT NOT NULL CHECK (invitation_type IN ('qr', 'code')),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'used', 'expired', 'revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- blocked_users
CREATE TABLE IF NOT EXISTS public.blocked_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  blocked_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (blocker_id, blocked_user_id),
  CHECK (blocker_id <> blocked_user_id)
);

-- 18.6 locations
CREATE TABLE IF NOT EXISTS public.locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  accuracy DOUBLE PRECISION,
  speed DOUBLE PRECISION,
  heading DOUBLE PRECISION,
  place_label TEXT,
  country TEXT,
  city TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18.7 emergency_events
CREATE TABLE IF NOT EXISTS public.emergency_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  emergency_type TEXT NOT NULL DEFAULT 'sos',
  message TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  place_label TEXT,
  location_timestamp TIMESTAMPTZ,
  event_status TEXT NOT NULL CHECK (
    event_status IN ('triggered', 'sending', 'delivered', 'acknowledged', 'resolved', 'cancelled', 'delivery_failed')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cancelled_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ
);

-- 18.8 emergency_recipients
CREATE TABLE IF NOT EXISTS public.emergency_recipients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  emergency_event_id UUID NOT NULL REFERENCES public.emergency_events(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  delivery_status TEXT NOT NULL DEFAULT 'sending' CHECK (delivery_status IN ('sending', 'delivered', 'acknowledged', 'failed')),
  delivered_at TIMESTAMPTZ,
  acknowledged_at TIMESTAMPTZ,
  UNIQUE (emergency_event_id, recipient_id)
);

-- 18.9 notification_logs
CREATE TABLE IF NOT EXISTS public.notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  notification_type TEXT NOT NULL,
  title_en TEXT NOT NULL,
  title_my TEXT NOT NULL,
  body_en TEXT NOT NULL,
  body_my TEXT NOT NULL,
  delivery_channel TEXT NOT NULL DEFAULT 'in_app',
  delivery_status TEXT NOT NULL DEFAULT 'delivered',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  received_at TIMESTAMPTZ,
  acknowledged_at TIMESTAMPTZ
);

-- 18.10 subscriptions
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL DEFAULT 'free' CHECK (plan_id IN ('free', 'premium', 'family')),
  subscription_status TEXT NOT NULL DEFAULT 'active' CHECK (subscription_status IN ('active', 'cancelled', 'expired')),
  start_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  renewal_date TIMESTAMPTZ,
  cancellation_date TIMESTAMPTZ
);

-- 18.11 payment_transactions
CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  payment_provider TEXT NOT NULL,
  transaction_reference TEXT NOT NULL,
  amount NUMERIC(10, 2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  payment_status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18.12 audit_logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  action_type TEXT NOT NULL,
  target_id TEXT,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_locations_user_recorded ON public.locations (user_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_connections_requester ON public.connections (requester_id, connection_status);
CREATE INDEX IF NOT EXISTS idx_connections_recipient ON public.connections (recipient_id, connection_status);
CREATE INDEX IF NOT EXISTS idx_emergency_events_sender ON public.emergency_events (sender_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_emergency_recipients_user ON public.emergency_recipients (recipient_id, delivery_status);
CREATE INDEX IF NOT EXISTS idx_notification_logs_user ON public.notification_logs (user_id, sent_at DESC);

-- ============================================================================
-- Helper Function: Authorized active connection check for RLS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.has_active_location_access(viewer_id UUID, target_user_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.connections c
    JOIN public.connection_permissions cp ON cp.connection_id = c.id
    JOIN public.users u ON u.id = target_user_id
    WHERE c.connection_status = 'active'
      AND c.sharing_status = 'active'
      AND cp.can_view_location = TRUE
      AND u.is_sharing_location = TRUE
      AND (
        (c.requester_id = viewer_id AND c.recipient_id = target_user_id)
        OR (c.recipient_id = viewer_id AND c.requester_id = target_user_id)
      )
  );
$$;

-- ============================================================================
-- Row Level Security (RLS) Policies
-- Note: Even administrators do NOT receive unrestricted SELECT on live locations.
-- ============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connection_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pairing_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocked_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Users can read/update themselves, and read basic profile of connected users
CREATE POLICY users_self_select ON public.users
  FOR SELECT USING (
    auth.uid() = id OR EXISTS (
      SELECT 1 FROM public.connections c
      WHERE c.connection_status IN ('pending', 'active')
        AND ((c.requester_id = auth.uid() AND c.recipient_id = users.id)
          OR (c.recipient_id = auth.uid() AND c.requester_id = users.id))
    )
  );

CREATE POLICY users_self_update ON public.users
  FOR UPDATE USING (auth.uid() = id);

-- Devices: owner only
CREATE POLICY devices_owner_all ON public.user_devices
  FOR ALL USING (auth.uid() = user_id);

-- Connections: participants only
CREATE POLICY connections_participant_select ON public.connections
  FOR SELECT USING (auth.uid() = requester_id OR auth.uid() = recipient_id);

CREATE POLICY connections_participant_update ON public.connections
  FOR UPDATE USING (auth.uid() = requester_id OR auth.uid() = recipient_id);

-- Connection permissions: participants only
CREATE POLICY connection_permissions_participant_select ON public.connection_permissions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.connections c
      WHERE c.id = connection_id AND (c.requester_id = auth.uid() OR c.recipient_id = auth.uid())
    )
  );

-- Pairing requests: requester only (redemption validated via trusted server API)
CREATE POLICY pairing_requester_all ON public.pairing_requests
  FOR ALL USING (auth.uid() = requester_id);

-- Blocked users: blocker only
CREATE POLICY blocked_owner_all ON public.blocked_users
  FOR ALL USING (auth.uid() = blocker_id);

-- Locations: strict owner or active authorized connection ONLY
CREATE POLICY locations_owner_insert ON public.locations
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY locations_authorized_select ON public.locations
  FOR SELECT USING (
    auth.uid() = user_id OR public.has_active_location_access(auth.uid(), user_id)
  );

-- Emergency events: sender or authorized recipient
CREATE POLICY emergency_events_select ON public.emergency_events
  FOR SELECT USING (
    auth.uid() = sender_id OR EXISTS (
      SELECT 1 FROM public.emergency_recipients er
      WHERE er.emergency_event_id = emergency_events.id AND er.recipient_id = auth.uid()
    )
  );

CREATE POLICY emergency_events_insert ON public.emergency_events
  FOR INSERT WITH CHECK (auth.uid() = sender_id);

CREATE POLICY emergency_events_update_sender ON public.emergency_events
  FOR UPDATE USING (auth.uid() = sender_id);

-- Emergency recipients: sender or recipient
CREATE POLICY emergency_recipients_select ON public.emergency_recipients
  FOR SELECT USING (
    auth.uid() = recipient_id OR EXISTS (
      SELECT 1 FROM public.emergency_events ee
      WHERE ee.id = emergency_event_id AND ee.sender_id = auth.uid()
    )
  );

CREATE POLICY emergency_recipients_ack_update ON public.emergency_recipients
  FOR UPDATE USING (auth.uid() = recipient_id);

-- Notification logs: recipient only
CREATE POLICY notifications_owner_all ON public.notification_logs
  FOR ALL USING (auth.uid() = user_id);

-- Subscriptions & payments: owner read only (writes handled server-side via service role)
CREATE POLICY subscriptions_owner_select ON public.subscriptions
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY payments_owner_select ON public.payment_transactions
  FOR SELECT USING (auth.uid() = user_id);

-- Audit logs: server-side service role & admin reads only
CREATE POLICY audit_logs_admin_select ON public.audit_logs
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );

-- Enable Supabase Realtime on live tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.locations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.emergency_events;
ALTER PUBLICATION supabase_realtime ADD TABLE public.emergency_recipients;
ALTER PUBLICATION supabase_realtime ADD TABLE public.connections;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notification_logs;
