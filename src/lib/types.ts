export type Language = "en" | "my";

export type AccountRole = "user" | "admin";
export type AccountStatus = "active" | "suspended" | "deleted";

export type LocationStatus =
  | "live"
  | "last_known"
  | "unavailable"
  | "gps_disabled"
  | "internet_disconnected"
  | "permission_denied"
  | "sharing_paused";

export type ConnectionStatus = "pending" | "active" | "rejected" | "disconnected";
export type SharingStatus = "active" | "paused" | "stopped";

export type EmergencyEventStatus =
  | "triggered"
  | "sending"
  | "delivered"
  | "acknowledged"
  | "resolved"
  | "cancelled"
  | "delivery_failed";

export interface PublicUser {
  id: string;
  full_name: string;
  email: string;
  phone_number: string | null;
  preferred_language: Language;
  profile_image: string | null;
  role: AccountRole;
  account_status: AccountStatus;
  is_sharing_location: boolean;
  location_history_enabled: boolean;
  location_retention_days: number;
  alarm_sound_enabled: boolean;
  push_notifications_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserDevice {
  id: string;
  user_id: string;
  device_name: string;
  platform: "web" | "android" | "ios";
  device_identifier: string;
  push_token_reference: string | null;
  notification_permission: "granted" | "denied" | "default";
  location_permission: "granted" | "denied" | "prompt";
  last_active_at: string;
  created_at: string;
}

export interface ConnectionPermissions {
  can_view_location: boolean;
  can_send_emergency: boolean;
  can_view_location_history: boolean;
  permission_updated_at: string;
}

export interface ConnectionView {
  id: string;
  requester_id: string;
  recipient_id: string;
  direction: "outgoing" | "incoming";
  peer: {
    id: string;
    full_name: string;
    email: string;
    phone_number: string | null;
    preferred_language: Language;
    profile_image: string | null;
    is_sharing_location: boolean;
  };
  connection_status: ConnectionStatus;
  sharing_status: SharingStatus;
  permissions: ConnectionPermissions;
  created_at: string;
  approved_at: string | null;
  disconnected_at: string | null;
  latest_location: ConnectedUserLocation | null;
}

export interface LocationPoint {
  id: string;
  user_id: string;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  speed: number | null;
  heading: number | null;
  place_label: string | null;
  country: string | null;
  city: string | null;
  recorded_at: string;
  received_at: string;
}

export interface ConnectedUserLocation {
  user_id: string;
  full_name: string;
  phone_number: string | null;
  connection_id: string;
  status: LocationStatus;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  speed: number | null;
  heading: number | null;
  place_label: string | null;
  country: string | null;
  city: string | null;
  recorded_at: string | null;
  received_at: string | null;
  is_stale: boolean;
  stale_seconds: number | null;
  can_view_history: boolean;
}

export interface EmergencyRecipientView {
  id: string;
  emergency_event_id: string;
  recipient_id: string;
  recipient_name: string;
  recipient_language: Language;
  delivery_status: "sending" | "delivered" | "acknowledged" | "failed";
  delivered_at: string | null;
  acknowledged_at: string | null;
}

export interface EmergencyEventView {
  id: string;
  sender_id: string;
  sender_name: string;
  sender_phone: string | null;
  emergency_type: string;
  message: string | null;
  latitude: number | null;
  longitude: number | null;
  place_label: string | null;
  location_timestamp: string | null;
  event_status: EmergencyEventStatus;
  created_at: string;
  cancelled_at: string | null;
  resolved_at: string | null;
  recipients: EmergencyRecipientView[];
  is_sender: boolean;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  notification_type:
    | "emergency_sos"
    | "emergency_cancelled"
    | "emergency_resolved"
    | "connection_request"
    | "connection_approved"
    | "connection_disconnected"
    | "security"
    | "system";
  title_en: string;
  title_my: string;
  body_en: string;
  body_my: string;
  delivery_channel: "web_sse" | "web_push" | "fcm" | "apns" | "in_app";
  delivery_status: "sent" | "delivered" | "acknowledged" | "failed";
  metadata: Record<string, unknown>;
  sent_at: string;
  received_at: string | null;
  acknowledged_at: string | null;
}

export interface SubscriptionView {
  id: string;
  user_id: string;
  plan_id: "free" | "premium" | "family";
  subscription_status: "active" | "cancelled" | "expired";
  start_date: string;
  renewal_date: string | null;
  cancellation_date: string | null;
}

export interface RealtimeMessage {
  type:
    | "connected"
    | "location_update"
    | "emergency_triggered"
    | "emergency_updated"
    | "connection_request"
    | "connection_updated"
    | "connection_disconnected"
    | "notification_created";
  payload: Record<string, unknown>;
  timestamp: string;
}
