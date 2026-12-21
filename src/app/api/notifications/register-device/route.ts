import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { dbRun } from "@/lib/db";
import { generateId } from "@/lib/crypto";

const deviceSchema = z.object({
  device_name: z.string().trim().min(1).max(100),
  platform: z.enum(["web", "android", "ios"]).optional().default("web"),
  device_identifier: z.string().trim().min(4).max(120),
  push_token_reference: z.string().trim().max(500).optional().nullable(),
  notification_permission: z.enum(["granted", "denied", "default"]).optional().default("default"),
  location_permission: z.enum(["granted", "denied", "prompt"]).optional().default("prompt"),
});

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const parsed = deviceSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid device registration payload." }, { status: 400 });
  }

  const d = parsed.data;
  const now = new Date().toISOString();

  await dbRun(
    `INSERT INTO user_devices (
      id, user_id, device_name, platform, device_identifier,
      push_token_reference, notification_permission, location_permission,
      last_active_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (user_id, device_identifier) DO UPDATE SET
      device_name = EXCLUDED.device_name,
      push_token_reference = COALESCE(EXCLUDED.push_token_reference, user_devices.push_token_reference),
      notification_permission = EXCLUDED.notification_permission,
      location_permission = EXCLUDED.location_permission,
      last_active_at = EXCLUDED.last_active_at`,
    [
      generateId(),
      auth.user.id,
      d.device_name,
      d.platform,
      d.device_identifier,
      d.push_token_reference ?? null,
      d.notification_permission,
      d.location_permission,
      now,
      now,
    ]
  );

  return NextResponse.json({ message: "Device registered.", updated_at: now });
}
