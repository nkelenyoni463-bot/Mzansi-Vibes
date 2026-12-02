import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";
import { deleteLiveInput } from "@/lib/cloudflare-stream";

export async function GET() {
  const session = await getSessionUser();
  if (session.profile?.role !== "admin") return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  const service = createServiceClient();
  const [{ data: broadcasts }, { data: reports }, { data: privileges }] = await Promise.all([
    service.from("live_broadcasts").select("*, clubs(id, company_name, city, province)").order("updated_at", { ascending: false }).limit(100),
    service.from("live_stream_reports").select("*, live_broadcasts(id,title,club_id,clubs(company_name))").order("created_at", { ascending: false }).limit(100),
    service.from("live_venue_privileges").select("*").order("updated_at", { ascending: false }),
  ]);
  return NextResponse.json({ broadcasts: broadcasts ?? [], reports: reports ?? [], privileges: privileges ?? [] });
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser();
  if (!session.user || session.profile?.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const broadcastId = typeof body.broadcastId === "string" ? body.broadcastId : null;
  const clubId = typeof body.clubId === "string" ? body.clubId : null;
  const action = body.action;
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (!["hide", "stop", "suspend_venue", "reinstate_venue"].includes(action) || reason.length < 3) {
    return NextResponse.json({ error: "Invalid moderation action" }, { status: 400 });
  }
  const service = createServiceClient();
  let targetClubId = clubId;
  if (broadcastId) {
    const { data: broadcast } = await service
      .from("live_broadcasts")
      .select("club_id, provider_input_id")
      .eq("id", broadcastId)
      .maybeSingle();
    if (!broadcast) return NextResponse.json({ error: "Broadcast not found" }, { status: 404 });
    targetClubId = broadcast.club_id;
    if (["hide", "stop"].includes(action) && broadcast.provider_input_id) {
      await deleteLiveInput(broadcast.provider_input_id).catch(() => null);
      await service.from("live_broadcasts").update({
        status: action === "hide" ? "SUSPENDED" : "SUSPENDED",
        ended_at: new Date().toISOString(),
      }).eq("id", broadcastId);
    }
  }
  if (!targetClubId) return NextResponse.json({ error: "Venue is required" }, { status: 400 });
  if (["suspend_venue", "reinstate_venue"].includes(action)) {
    await service.from("live_venue_privileges").upsert({
      club_id: targetClubId,
      suspended: action === "suspend_venue",
      suspended_reason: action === "suspend_venue" ? reason : null,
      suspended_at: action === "suspend_venue" ? new Date().toISOString() : null,
      suspended_by: action === "suspend_venue" ? session.user.id : null,
    });
  }
  await service.from("live_moderation_actions").insert({
    broadcast_id: broadcastId,
    club_id: targetClubId,
    admin_id: session.user.id,
    action,
    reason,
  });
  return NextResponse.json({ ok: true });
}
