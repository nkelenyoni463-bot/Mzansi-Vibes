import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";
import { isLiveTransitionAllowed } from "@/lib/live";
import { createLiveInput } from "@/lib/cloudflare-stream";

export const runtime = "nodejs";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSessionUser();
  if (!session.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const service = createServiceClient();
  const { data: broadcast } = await service
    .from("live_broadcasts")
    .select("status, club_id, provider_input_id, title, clubs(owner_id, company_name)")
    .eq("id", id)
    .maybeSingle();
  if (!broadcast || broadcast.clubs?.owner_id !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!["DRAFT", "SCHEDULED", "PREPARING", "READY"].includes(broadcast.status)) {
    return NextResponse.json({ error: "Broadcast cannot be started from this state" }, { status: 409 });
  }
  let providerInputId = broadcast.provider_input_id;
  if (!providerInputId) {
    if (!isLiveTransitionAllowed(broadcast.status, "PREPARING")) {
      return NextResponse.json({ error: "Broadcast cannot be started from this state" }, { status: 409 });
    }
    try {
      const input = await createLiveInput(`${broadcast.clubs?.company_name || "ZIYAWA"} - ${broadcast.title}`);
      providerInputId = String(input.uid || "");
      if (!providerInputId) throw new Error("Provider did not return an input ID");
    } catch (error) {
      await service.from("live_broadcasts").update({
        status: "FAILED",
        failure_reason: error instanceof Error ? error.message : "Provider setup failed",
      }).eq("id", id);
      return NextResponse.json({ error: "Provider setup failed" }, { status: 502 });
    }
  }
  const { error } = await service.from("live_broadcasts").update({
    status: "READY",
    provider_input_id: providerInputId,
    provider_playback_id: providerInputId,
  }).eq("id", id);
  if (error) {
    if (error.code === "23505") return NextResponse.json({ error: "This venue already has an active broadcast" }, { status: 409 });
    return NextResponse.json({ error: "Could not start broadcast" }, { status: 500 });
  }
  return NextResponse.json({ status: "PREPARING" });
}
