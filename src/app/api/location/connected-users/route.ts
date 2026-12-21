import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getAuthorizedConnectedLocations } from "@/lib/queries";

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const connectedUsers = await getAuthorizedConnectedLocations(auth.user.id);
  return NextResponse.json({ connected_users: connectedUsers });
}
