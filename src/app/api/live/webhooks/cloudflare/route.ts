import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

function validSignature(raw: string, req: NextRequest) {
  const secret = process.env.STREAM_PROVIDER_WEBHOOK_SECRET;
  if (!secret) return false;
  const digest = createHmac("sha256", secret).update(raw).digest("hex");
  const candidates = [
    req.headers.get("cf-webhook-signature"),
    req.headers.get("x-webhook-signature"),
    req.headers.get("webhook-signature"),
  ].filter(Boolean) as string[];
  return candidates.some((candidate) => {
    const values = candidate.includes(",")
      ? candidate.split(",").map((v) => v.trim().replace(/^v1=/, "")).filter(Boolean)
      : [candidate.replace(/^sha256=/, "")];
    return values.some((value) => {
      if (value.length !== digest.length) return false;
      try {
        return timingSafeEqual(Buffer.from(value), Buffer.from(digest));
      } catch {
        return false;
      }
    });
  });
}

export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!validSignature(raw, req)) return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  const payload = JSON.parse(raw || "{}") as Record<string, unknown>;
  const eventId = String(payload.id || payload.event_id || payload.eventId || "");
  const type = String(payload.type || payload.event || payload.name || "").toLowerCase();
  const data = (payload.data || payload.live_input || payload) as Record<string, unknown>;
  const inputId = String(
    data.uid || data.live_input_uid || data.liveInputUid ||
    payload.live_input_uid || payload.liveInputUid || ""
  );
  if (!inputId) return NextResponse.json({ ok: true, ignored: "missing provider input" });

  const service = createServiceClient();
  const { data: broadcast } = await service
    .from("live_broadcasts")
    .select("id, status")
    .eq("provider_input_id", inputId)
    .maybeSingle();
  if (!broadcast) return NextResponse.json({ ok: true, ignored: "unknown provider input" });

  if (eventId) {
    const { data: existing } = await service
      .from("live_broadcast_events")
      .select("id")
      .eq("provider_event_id", eventId)
      .maybeSingle();
    if (existing) return NextResponse.json({ ok: true, duplicate: true });
  }

  await service.from("live_broadcast_events").insert({
    broadcast_id: broadcast.id,
    event_type: type || "unknown",
    provider_event_id: eventId || null,
    payload,
  });

  const endedOrSuspended = ["ENDED", "CANCELLED", "FAILED", "SUSPENDED"].includes(broadcast.status);
  let nextStatus: string | null = null;
  if (!endedOrSuspended && (type.includes("connected") || type.includes("live.started") || type.includes("stream.live"))) {
    nextStatus = "LIVE";
  } else if (!endedOrSuspended && (type.includes("disconnected") || type.includes("stream.disconnected"))) {
    nextStatus = broadcast.status === "LIVE" ? "RECONNECTING" : broadcast.status;
  } else if (!endedOrSuspended && (type.includes("ready") || type.includes("input.created"))) {
    nextStatus = broadcast.status === "DRAFT" ? "READY" : broadcast.status;
  }

  if (nextStatus && nextStatus !== broadcast.status) {
    const patch: Record<string, unknown> = {
      status: nextStatus,
      last_provider_sync_at: new Date().toISOString(),
    };
    if (nextStatus === "LIVE") {
      if (broadcast.status !== "LIVE") patch.started_at = new Date().toISOString();
    }
    await service.from("live_broadcasts").update(patch).eq("id", broadcast.id);
  }
  return NextResponse.json({ ok: true });
}
