import { EventEmitter } from "node:events";
import type { RealtimeMessage } from "./types";

interface RealtimeHub {
  emitter: EventEmitter;
}

const globalForRealtime = globalThis as unknown as {
  __nearlyRealtimeHub?: RealtimeHub;
};

function getHub(): RealtimeHub {
  if (!globalForRealtime.__nearlyRealtimeHub) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(500);
    globalForRealtime.__nearlyRealtimeHub = { emitter };
  }
  return globalForRealtime.__nearlyRealtimeHub;
}

export function subscribeUserEvents(
  userId: string,
  listener: (msg: RealtimeMessage) => void
): () => void {
  const { emitter } = getHub();
  const channel = `user:${userId}`;
  emitter.on(channel, listener);
  return () => {
    emitter.off(channel, listener);
  };
}

export function publishUserEvent(
  userId: string,
  type: RealtimeMessage["type"],
  payload: Record<string, unknown>
): void {
  const { emitter } = getHub();
  const message: RealtimeMessage = {
    type,
    payload,
    timestamp: new Date().toISOString(),
  };
  emitter.emit(`user:${userId}`, message);
}

export function publishToUsers(
  userIds: string[],
  type: RealtimeMessage["type"],
  payload: Record<string, unknown>
): void {
  const unique = Array.from(new Set(userIds));
  for (const userId of unique) {
    publishUserEvent(userId, type, payload);
  }
}
