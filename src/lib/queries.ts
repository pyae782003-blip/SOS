import { dbAll, dbGet, dbRun } from "./db";
import { generateId } from "./crypto";
import { computeLocationStatus } from "./location-status";
import { publishUserEvent } from "./realtime";
import type {
  ConnectedUserLocation,
  ConnectionView,
  EmergencyEventView,
  EmergencyRecipientView,
  Language,
  LocationPoint,
  NotificationItem,
} from "./types";

export async function getLatestLocationForUser(userId: string): Promise<LocationPoint | null> {
  const row = await dbGet<LocationPoint>(
    `SELECT id, user_id, latitude, longitude, accuracy, speed, heading,
            place_label, country, city, recorded_at, received_at
     FROM locations
     WHERE user_id = ?
     ORDER BY recorded_at DESC
     LIMIT 1`,
    [userId]
  );
  if (!row) return null;
  return {
    ...row,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    accuracy: row.accuracy != null ? Number(row.accuracy) : null,
    speed: row.speed != null ? Number(row.speed) : null,
    heading: row.heading != null ? Number(row.heading) : null,
  };
}

export async function getAuthorizedConnectedLocations(
  viewerId: string
): Promise<ConnectedUserLocation[]> {
  const rows = await dbAll<{
    connection_id: string;
    sharing_status: string;
    can_view_location: number;
    can_view_location_history: number;
    peer_id: string;
    full_name: string;
    phone_number: string | null;
    is_sharing_location: number;
  }>(
    `SELECT
      c.id AS connection_id,
      c.sharing_status,
      cp.can_view_location,
      cp.can_view_location_history,
      u.id AS peer_id,
      u.full_name,
      u.phone_number,
      u.is_sharing_location
     FROM connections c
     JOIN connection_permissions cp ON cp.connection_id = c.id
     JOIN users u ON u.id = CASE WHEN c.requester_id = ? THEN c.recipient_id ELSE c.requester_id END
     WHERE (c.requester_id = ? OR c.recipient_id = ?)
       AND c.connection_status = 'active'
       AND u.account_status = 'active'`,
    [viewerId, viewerId, viewerId]
  );

  return Promise.all(
    rows.map(async (row) => {
      const canView = Boolean(row.can_view_location);
      const latest = canView ? await getLatestLocationForUser(row.peer_id) : null;
      const device = await dbGet<{ location_permission: string }>(
        `SELECT location_permission
         FROM user_devices
         WHERE user_id = ?
         ORDER BY last_active_at DESC
         LIMIT 1`,
        [row.peer_id]
      );

      if (!canView) {
        return {
          user_id: row.peer_id,
          full_name: row.full_name,
          phone_number: row.phone_number,
          connection_id: row.connection_id,
          status: "permission_denied" as const,
          latitude: null,
          longitude: null,
          accuracy: null,
          speed: null,
          heading: null,
          place_label: null,
          country: null,
          city: null,
          recorded_at: null,
          received_at: null,
          is_stale: true,
          stale_seconds: null,
          can_view_history: false,
        };
      }

      const computed = computeLocationStatus({
        isSharingEnabled: Boolean(row.is_sharing_location),
        connectionSharingStatus: row.sharing_status,
        deviceLocationPermission: device?.location_permission ?? null,
        recordedAt: latest?.recorded_at ?? null,
      });

      const revealCoords =
        computed.status === "live" || computed.status === "last_known";

      return {
        user_id: row.peer_id,
        full_name: row.full_name,
        phone_number: row.phone_number,
        connection_id: row.connection_id,
        status: computed.status,
        latitude: revealCoords && latest ? latest.latitude : null,
        longitude: revealCoords && latest ? latest.longitude : null,
        accuracy: revealCoords && latest ? latest.accuracy : null,
        speed: revealCoords && latest ? latest.speed : null,
        heading: revealCoords && latest ? latest.heading : null,
        place_label: revealCoords && latest ? latest.place_label : null,
        country: revealCoords && latest ? latest.country : null,
        city: revealCoords && latest ? latest.city : null,
        recorded_at: latest?.recorded_at ?? null,
        received_at: latest?.received_at ?? null,
        is_stale: computed.isStale,
        stale_seconds: computed.staleSeconds,
        can_view_history: Boolean(row.can_view_location_history),
      };
    })
  );
}

export async function getConnectionsForUser(userId: string): Promise<ConnectionView[]> {
  const rows = await dbAll<{
    id: string;
    requester_id: string;
    recipient_id: string;
    connection_status: "pending" | "active" | "rejected" | "disconnected";
    sharing_status: "active" | "paused" | "stopped";
    created_at: string;
    approved_at: string | null;
    disconnected_at: string | null;
    can_view_location: number | null;
    can_send_emergency: number | null;
    can_view_location_history: number | null;
    permission_updated_at: string | null;
    peer_id: string;
    peer_name: string;
    peer_email: string;
    peer_phone: string | null;
    peer_language: Language;
    peer_image: string | null;
    peer_sharing: number;
  }>(
    `SELECT
      c.id,
      c.requester_id,
      c.recipient_id,
      c.connection_status,
      c.sharing_status,
      c.created_at,
      c.approved_at,
      c.disconnected_at,
      cp.can_view_location,
      cp.can_send_emergency,
      cp.can_view_location_history,
      cp.permission_updated_at,
      u.id AS peer_id,
      u.full_name AS peer_name,
      u.email AS peer_email,
      u.phone_number AS peer_phone,
      u.preferred_language AS peer_language,
      u.profile_image AS peer_image,
      u.is_sharing_location AS peer_sharing
     FROM connections c
     LEFT JOIN connection_permissions cp ON cp.connection_id = c.id
     JOIN users u ON u.id = CASE WHEN c.requester_id = ? THEN c.recipient_id ELSE c.requester_id END
     WHERE (c.requester_id = ? OR c.recipient_id = ?)
       AND c.connection_status IN ('pending', 'active')
     ORDER BY
       CASE c.connection_status WHEN 'pending' THEN 0 ELSE 1 END,
       c.created_at DESC`,
    [userId, userId, userId]
  );

  const authLocations = await getAuthorizedConnectedLocations(userId);
  const locationMap = new Map(authLocations.map((loc) => [loc.connection_id, loc]));

  return rows.map((r) => ({
    id: r.id,
    requester_id: r.requester_id,
    recipient_id: r.recipient_id,
    direction: r.requester_id === userId ? "outgoing" : "incoming",
    peer: {
      id: r.peer_id,
      full_name: r.peer_name,
      email: r.peer_email,
      phone_number: r.peer_phone,
      preferred_language: r.peer_language,
      profile_image: r.peer_image,
      is_sharing_location: Boolean(r.peer_sharing),
    },
    connection_status: r.connection_status,
    sharing_status: r.sharing_status,
    permissions: {
      can_view_location: Boolean(r.can_view_location ?? 1),
      can_send_emergency: Boolean(r.can_send_emergency ?? 1),
      can_view_location_history: Boolean(r.can_view_location_history ?? 0),
      permission_updated_at: r.permission_updated_at ?? r.created_at,
    },
    created_at: r.created_at,
    approved_at: r.approved_at,
    disconnected_at: r.disconnected_at,
    latest_location: locationMap.get(r.id) ?? null,
  }));
}

export async function getActivePeerIdsForLocation(userId: string): Promise<string[]> {
  const rows = await dbAll<{ peer_id: string }>(
    `SELECT CASE WHEN c.requester_id = ? THEN c.recipient_id ELSE c.requester_id END AS peer_id
     FROM connections c
     JOIN connection_permissions cp ON cp.connection_id = c.id
     WHERE (c.requester_id = ? OR c.recipient_id = ?)
       AND c.connection_status = 'active'
       AND c.sharing_status = 'active'
       AND cp.can_view_location = 1`,
    [userId, userId, userId]
  );
  return rows.map((r) => r.peer_id);
}

export async function getEmergencyEventById(
  eventId: string,
  viewerId: string
): Promise<EmergencyEventView | null> {
  const row = await dbGet<{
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
    event_status: EmergencyEventView["event_status"];
    created_at: string;
    cancelled_at: string | null;
    resolved_at: string | null;
  }>(
    `SELECT e.*, u.full_name AS sender_name, u.phone_number AS sender_phone
     FROM emergency_events e
     JOIN users u ON u.id = e.sender_id
     WHERE e.id = ?`,
    [eventId]
  );

  if (!row) return null;

  const recipients = await dbAll<EmergencyRecipientView>(
    `SELECT er.*, u.full_name AS recipient_name, u.preferred_language AS recipient_language
     FROM emergency_recipients er
     JOIN users u ON u.id = er.recipient_id
     WHERE er.emergency_event_id = ?`,
    [eventId]
  );

  const isAuthorized =
    row.sender_id === viewerId || recipients.some((r) => r.recipient_id === viewerId);
  if (!isAuthorized) return null;

  return {
    id: row.id,
    sender_id: row.sender_id,
    sender_name: row.sender_name,
    sender_phone: row.sender_phone,
    emergency_type: row.emergency_type,
    message: row.message,
    latitude: row.latitude != null ? Number(row.latitude) : null,
    longitude: row.longitude != null ? Number(row.longitude) : null,
    place_label: row.place_label,
    location_timestamp: row.location_timestamp,
    event_status: row.event_status,
    created_at: row.created_at,
    cancelled_at: row.cancelled_at,
    resolved_at: row.resolved_at,
    recipients,
    is_sender: row.sender_id === viewerId,
  };
}

export async function getEmergencyEventsForUser(userId: string): Promise<EmergencyEventView[]> {
  const rows = await dbAll<{ id: string }>(
    `SELECT DISTINCT e.id, e.created_at
     FROM emergency_events e
     LEFT JOIN emergency_recipients er ON er.emergency_event_id = e.id
     WHERE e.sender_id = ? OR er.recipient_id = ?
     ORDER BY e.created_at DESC
     LIMIT 30`,
    [userId, userId]
  );

  const events: EmergencyEventView[] = [];
  for (const r of rows) {
    const ev = await getEmergencyEventById(r.id, userId);
    if (ev) events.push(ev);
  }
  return events;
}

export async function createNotification(params: {
  userId: string;
  type: NotificationItem["notification_type"];
  titleEn: string;
  titleMy: string;
  bodyEn: string;
  bodyMy: string;
  channel?: NotificationItem["delivery_channel"];
  metadata?: Record<string, unknown>;
}): Promise<NotificationItem> {
  const id = generateId();
  const now = new Date().toISOString();
  const channel = params.channel ?? "web_sse";
  const metadata = params.metadata ?? {};

  await dbRun(
    `INSERT INTO notification_logs (
      id, user_id, notification_type, title_en, title_my, body_en, body_my,
      delivery_channel, delivery_status, metadata_json, sent_at, received_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'delivered', ?, ?, ?)`,
    [
      id,
      params.userId,
      params.type,
      params.titleEn,
      params.titleMy,
      params.bodyEn,
      params.bodyMy,
      channel,
      JSON.stringify(metadata),
      now,
      now,
    ]
  );

  const item: NotificationItem = {
    id,
    user_id: params.userId,
    notification_type: params.type,
    title_en: params.titleEn,
    title_my: params.titleMy,
    body_en: params.bodyEn,
    body_my: params.bodyMy,
    delivery_channel: channel,
    delivery_status: "delivered",
    metadata,
    sent_at: now,
    received_at: now,
    acknowledged_at: null,
  };

  publishUserEvent(params.userId, "notification_created", { notification: item });
  return item;
}
