import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getEmergencyEventsForUser } from "@/lib/queries";

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const events = await getEmergencyEventsForUser(auth.user.id);
  return NextResponse.json({ events });
}
