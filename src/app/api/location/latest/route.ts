import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getLatestLocationForUser } from "@/lib/queries";
import { computeLocationStatus } from "@/lib/location-status";

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const latest = await getLatestLocationForUser(auth.user.id);
  const statusInfo = computeLocationStatus({
    isSharingEnabled: auth.user.is_sharing_location,
    connectionSharingStatus: auth.user.is_sharing_location ? "active" : "paused",
    recordedAt: latest?.recorded_at ?? null,
  });

  return NextResponse.json({
    location: latest,
    is_sharing_location: auth.user.is_sharing_location,
    status: statusInfo.status,
    is_stale: statusInfo.isStale,
    stale_seconds: statusInfo.staleSeconds,
  });
}
