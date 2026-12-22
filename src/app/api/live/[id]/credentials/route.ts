
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";
import { getLiveInput } from "@/lib/cloudflare-stream";

export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getSessionUser();

  if (!session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const service = createServiceClient();

  const { data: broadcast, error: broadcastError } = await service
    .from("live_broadcasts")
    .select("club_id, provider_input_id, status")
    .eq("id", id)
    .maybeSingle();
  if (broadcastError) {
    return NextResponse.json({ error: broadcastError.message }, { status: 500 });
  }

  if (!broadcast) {
    return NextResponse.json({ error: "Broadcast not found" }, { status: 404 });
  }
  if (!["SCHEDULED", "PREPARING", "READY", "LIVE", "RECONNECTING"].includes(broadcast.status)) {
    return NextResponse.json({ error: "This broadcast is no longer active" }, { status: 409 });
  }
  const { data: club, error: clubError } = await service
    .from("clubs")
    .select("owner_id")
    .eq("id", broadcast.club_id)
    .maybeSingle();
  if (clubError) {
    return NextResponse.json({ error: clubError.message }, { status: 500 });
  }

  if (!club || (club.owner_id !== session.user.id && session.profile?.role !== "admin")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!broadcast.provider_input_id) {
    return NextResponse.json(
      { error: "This broadcast has no provider input yet" },
      { status: 409 }
    );
  }

  try {
    const input = await getLiveInput(broadcast.provider_input_id);
    const rtmpsUrl = input.rtmps?.url;
    const streamKey = input.rtmps?.streamKey || input.rtmps?.key;

    if (!rtmpsUrl || !streamKey) {
      return NextResponse.json(
        { error: "The provider did not return connection details" },
        { status: 502 }
      );
    }

    return NextResponse.json({ ingestUrl: rtmpsUrl, streamKey });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not retrieve connection details",
      },
      { status: 502 }
    );
  }
}
