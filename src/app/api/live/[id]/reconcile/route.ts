import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";
import { getLiveInput, isProviderConnected } from "@/lib/cloudflare-stream";
import { isLiveTransitionAllowed } from "@/lib/live";

export const runtime = "nodejs";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSessionUser();
  if (!session.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const service = createServiceClient();
  const { data: broadcast } = await service
    .from("live_broadcasts")
    .select("status, provider_input_id, started_at, clubs(owner_id)")
    .eq("id", id)
    .maybeSingle();
  if (!broadcast || (broadcast.clubs?.owner_id !== session.user.id && session.profile?.role !== "admin")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!broadcast.provider_input_id) return NextResponse.json({ status: broadcast.status });
  try {
    const input = await getLiveInput(broadcast.provider_input_id);
    const connected = isProviderConnected(input);
    const patch: Record<string, unknown> = { last_provider_sync_at: new Date().toISOString() };
    if (connected && broadcast.status !== "LIVE" && isLiveTransitionAllowed(broadcast.status, "LIVE")) {
      patch.status = "LIVE";
      patch.started_at = broadcast.started_at || new Date().toISOString();
    } else if (!connected && broadcast.status === "LIVE") {
      const grace = Number(process.env.LIVE_RECONNECT_GRACE_SECONDS || 180);
      const elapsed = broadcast.started_at
        ? (Date.now() - new Date(broadcast.started_at).getTime()) / 1000
        : 0;
      if (elapsed <= Number(process.env.LIVE_MAX_DURATION_SECONDS || 14400) + grace) {
        patch.status = "RECONNECTING";
      }
    }
    await service.from("live_broadcasts").update(patch).eq("id", id);
    return NextResponse.json({ status: patch.status || broadcast.status, connected });
  } catch (error) {
    return NextResponse.json({
      status: broadcast.status,
      error: error instanceof Error ? error.message : "Provider reconciliation failed",
    }, { status: 502 });
  }
}
