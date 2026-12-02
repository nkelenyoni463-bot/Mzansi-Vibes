import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const broadcastId = typeof body.broadcastId === "string" ? body.broadcastId : "";
  const reason = typeof body.reason === "string" ? body.reason : "";
  const details = typeof body.details === "string" ? body.details.trim() : null;
  if (!broadcastId || !["privacy", "copyright", "harmful", "inappropriate", "illegal", "other"].includes(reason)) {
    return NextResponse.json({ error: "Invalid report" }, { status: 400 });
  }
  if (details && details.length > 2000) {
    return NextResponse.json({ error: "Details are too long" }, { status: 400 });
  }
  const session = await getSessionUser();
  const service = createServiceClient();
  const { data: broadcast } = await service.from("live_broadcasts").select("id").eq("id", broadcastId).maybeSingle();
  if (!broadcast) return NextResponse.json({ error: "Broadcast not found" }, { status: 404 });
  const { error } = await service.from("live_stream_reports").insert({
    broadcast_id: broadcastId,
    reporter_id: session.user?.id ?? null,
    reason,
    details,
  });
  if (error) return NextResponse.json({ error: "Could not submit report" }, { status: 500 });
  return NextResponse.json({ ok: true }, { status: 201 });
}
