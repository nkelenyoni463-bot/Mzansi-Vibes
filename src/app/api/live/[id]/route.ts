import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";
import { deleteLiveInput, getLiveInput } from "@/lib/cloudflare-stream";
import { isLiveTransitionAllowed } from "@/lib/live";
import type { LiveBroadcastStatus } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSessionUser();
  const service = createServiceClient();
  const { data: broadcast } = await service
    .from("live_broadcasts")
    .select("*, clubs(id, company_name, city, province, address, cover_image_url, slug, owner_id)")
    .eq("id", id)
    .maybeSingle();
  if (!broadcast) return NextResponse.json({ error: "Broadcast not found" }, { status: 404 });
  const owner = broadcast.clubs?.owner_id === session.user?.id;
  const isPublic = ["LIVE", "RECONNECTING", "SCHEDULED"].includes(broadcast.status);
  if (!isPublic && !owner && session.profile?.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const safe = { ...broadcast };
  delete (safe as Record<string, unknown>).provider_input_id;
  return NextResponse.json({ broadcast: safe });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSessionUser();
  if (!session.user || session.profile?.role !== "club_owner") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const service = createServiceClient();
  const { data: broadcast } = await service
    .from("live_broadcasts")
    .select("*, clubs(owner_id)")
    .eq("id", id)
    .maybeSingle();
  if (!broadcast || broadcast.clubs?.owner_id !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!["DRAFT", "SCHEDULED", "READY", "PREPARING"].includes(broadcast.status)) {
    return NextResponse.json({ error: "This broadcast can no longer be edited" }, { status: 409 });
  }

  const patch: Record<string, unknown> = {};
  for (const [key, value, max] of [
    ["title", body.title, 120],
    ["description", body.description, 2000],
    ["performer_name", body.performerName, 120],
    ["event_name", body.eventName, 120],
  ] as const) {
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed.length > max) return NextResponse.json({ error: `Invalid ${key}` }, { status: 400 });
      patch[key] = trimmed || null;
    }
  }
  if (typeof body.posterUrl === "string") {
    if (body.posterUrl && !/^https?:\/\//i.test(body.posterUrl)) {
      return NextResponse.json({ error: "Poster URL must use HTTP(S)" }, { status: 400 });
    }
    patch.poster_url = body.posterUrl.trim() || null;
  }
  if (body.scheduledStartAt !== undefined) {
    const start = body.scheduledStartAt ? new Date(body.scheduledStartAt) : null;
    if (body.scheduledStartAt && (!start || Number.isNaN(start.getTime()))) {
      return NextResponse.json({ error: "Invalid scheduled start" }, { status: 400 });
    }
    patch.scheduled_start_at = start?.toISOString() ?? null;
  }
  if (body.scheduledEndAt !== undefined) {
    const end = body.scheduledEndAt ? new Date(body.scheduledEndAt) : null;
    if (body.scheduledEndAt && (!end || Number.isNaN(end.getTime()))) {
      return NextResponse.json({ error: "Invalid scheduled end" }, { status: 400 });
    }
    patch.scheduled_end_at = end?.toISOString() ?? null;
  }
  if (patch.scheduled_start_at && patch.scheduled_end_at &&
      new Date(String(patch.scheduled_end_at)) <= new Date(String(patch.scheduled_start_at))) {
    return NextResponse.json({ error: "Scheduled end must be after start" }, { status: 400 });
  }
  if (patch.scheduled_start_at) patch.status = "SCHEDULED";
  const { error } = await service.from("live_broadcasts").update(patch).eq("id", id);
  if (error) return NextResponse.json({ error: "Could not update broadcast" }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSessionUser();
  if (!session.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const service = createServiceClient();
  const { data: broadcast } = await service
    .from("live_broadcasts")
    .select("*, clubs(owner_id)")
    .eq("id", id)
    .maybeSingle();
  if (!broadcast || (broadcast.clubs?.owner_id !== session.user.id && session.profile?.role !== "admin")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const to: LiveBroadcastStatus = ["LIVE", "RECONNECTING", "READY", "PREPARING"].includes(broadcast.status) ? "ENDED" : "CANCELLED";
  if (!isLiveTransitionAllowed(broadcast.status, to)) {
    return NextResponse.json({ error: "This broadcast cannot be ended" }, { status: 409 });
  }
  if (broadcast.provider_input_id) {
    try { await deleteLiveInput(broadcast.provider_input_id); } catch {}
  }
  const { error } = await service.from("live_broadcasts").update({
    status: to,
    ended_at: new Date().toISOString(),
  }).eq("id", id);
  if (error) return NextResponse.json({ error: "Could not end broadcast" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
