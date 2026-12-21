import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getEmergencyEventById } from "@/lib/queries";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ event_id: string }> }
) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { event_id } = await context.params;
  const event = await getEmergencyEventById(event_id, auth.user.id);
  if (!event) {
    return NextResponse.json({ error: "Emergency event not found." }, { status: 404 });
  }

  return NextResponse.json({ event });
}
