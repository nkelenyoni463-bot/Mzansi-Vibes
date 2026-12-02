import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";
import { createLiveInput } from "@/lib/cloudflare-stream";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const session = await getSessionUser();
  const status = req.nextUrl.searchParams.get("status");
  const type = req.nextUrl.searchParams.get("type");
  if (status !== "all") {
    const publicClient = session.supabase;
    if (!publicClient) return NextResponse.json({ broadcasts: [] });
    const requestedType = type && ["VENUE_CAMERA", "DJ_PERFORMANCE"].includes(type) ? type : null;
    let query = publicClient.from("live_public_broadcasts").select("*")
      .in("status", status === "scheduled" ? ["SCHEDULED"] : ["LIVE", "RECONNECTING"])
      .order(status === "scheduled" ? "scheduled_start_at" : "started_at", { ascending: status === "scheduled" })
      .limit(24);
    if (requestedType) query = query.eq("type", requestedType);
    const { data, error } = await query;
    if (error) return NextResponse.json({ error: "Could not load broadcasts" }, { status: 500 });
    return NextResponse.json({ broadcasts: data ?? [] });
  }
  const service = createServiceClient();
  if (status === "all" && session.user && session.profile?.role === "club_owner") {
    const { data: clubs } = await service.from("clubs").select("id").eq("owner_id", session.user.id);
    const clubIds = (clubs ?? []).map((club) => club.id);
    if (clubIds.length === 0) return NextResponse.json({ broadcasts: [] });
    const { data, error } = await service
      .from("live_broadcasts")
      .select("*, clubs(id, company_name, city, province, address, cover_image_url, slug)")
      .in("club_id", clubIds)
      .order("updated_at", { ascending: false })
      .limit(100);
    if (error) return NextResponse.json({ error: "Could not load broadcasts" }, { status: 500 });
    return NextResponse.json({ broadcasts: data ?? [] });
  }
  let query = service
    .from("live_broadcasts")
    .select("id, club_id, type, title, description, performer_name, event_name, poster_url, status, scheduled_start_at, scheduled_end_at, started_at, provider_playback_id, created_at, clubs(id, company_name, city, province, address, cover_image_url, slug)")
    .in("status", status === "scheduled" ? ["SCHEDULED"] : ["LIVE", "RECONNECTING"])
    .order(status === "scheduled" ? "scheduled_start_at" : "started_at", { ascending: status === "scheduled" })
    .limit(24);
  if (type && ["VENUE_CAMERA", "DJ_PERFORMANCE"].includes(type)) {
    query = query.eq("type", type);
  }
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: "Could not load broadcasts" }, { status: 500 });
  return NextResponse.json({ broadcasts: data ?? [] });
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser();
  if (!session.user || session.profile?.role !== "club_owner") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const clubId = typeof body.clubId === "string" ? body.clubId : "";
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : null;
  const performerName = typeof body.performerName === "string" ? body.performerName.trim() : null;
  const eventName = typeof body.eventName === "string" ? body.eventName.trim() : null;
  const posterUrl = typeof body.posterUrl === "string" ? body.posterUrl.trim() : null;
  const type = body.type;
  if (!clubId || title.length < 3 || title.length > 120) {
    return NextResponse.json({ error: "A venue and valid title are required" }, { status: 400 });
  }
  if (!["VENUE_CAMERA", "DJ_PERFORMANCE"].includes(type)) {
    return NextResponse.json({ error: "Invalid broadcast type" }, { status: 400 });
  }
  if (!body.privacyAcknowledged || !body.rightsAcknowledged) {
    return NextResponse.json({ error: "Privacy and broadcast-rights acknowledgements are required" }, { status: 400 });
  }
  if (posterUrl && !/^https?:\/\//i.test(posterUrl)) {
    return NextResponse.json({ error: "Poster URL must use HTTP(S)" }, { status: 400 });
  }
  const scheduledStart = body.scheduledStartAt ? new Date(body.scheduledStartAt) : null;
  const scheduledEnd = body.scheduledEndAt ? new Date(body.scheduledEndAt) : null;
  if ((scheduledStart && Number.isNaN(scheduledStart.getTime())) || (scheduledEnd && Number.isNaN(scheduledEnd.getTime()))) {
    return NextResponse.json({ error: "Invalid schedule" }, { status: 400 });
  }
  if (scheduledStart && scheduledEnd && scheduledEnd <= scheduledStart) {
    return NextResponse.json({ error: "Scheduled end must be after start" }, { status: 400 });
  }

  const service = createServiceClient();
  const [{ data: club }, { data: privilege }] = await Promise.all([
    service.from("clubs").select("id, owner_id, company_name, status").eq("id", clubId).maybeSingle(),
    service.from("live_venue_privileges").select("suspended").eq("club_id", clubId).maybeSingle(),
  ]);
  if (!club || club.owner_id !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (privilege?.suspended) {
    return NextResponse.json({ error: "Live privileges are suspended for this venue" }, { status: 403 });
  }
  if (club.status !== "active") {
    return NextResponse.json({ error: "The venue listing must be active before broadcasting" }, { status: 403 });
  }

  const initialStatus = scheduledStart ? "SCHEDULED" : "DRAFT";
  const { data: existing } = await service
    .from("live_broadcasts")
    .select("id")
    .eq("club_id", clubId)
    .in("status", ["PREPARING", "READY", "LIVE", "RECONNECTING"])
    .limit(1)
    .maybeSingle();
  if (existing) return NextResponse.json({ error: "This venue already has an active broadcast" }, { status: 409 });

  let providerInputId: string | null = null;
  let providerPlaybackId: string | null = null;
  let status = initialStatus;
  if (!scheduledStart) {
    try {
      const input = await createLiveInput(`${club.company_name} - ${title}`);
      providerInputId = String(input.uid || "");
      providerPlaybackId = String(input.uid || "") || null;
      if (!providerInputId) throw new Error("Provider did not return an input ID");
      status = "PREPARING";
    } catch (error) {
      const { data: failed } = await service.from("live_broadcasts").insert({
        club_id: clubId,
        created_by: session.user.id,
        type,
        title,
        description,
        performer_name: performerName,
        event_name: eventName,
        poster_url: posterUrl,
        status: "FAILED",
        rights_acknowledged: true,
        privacy_acknowledged: true,
        failure_reason: error instanceof Error ? error.message : "Provider setup failed",
      }).select("id").single();
      return NextResponse.json({ error: "Provider setup failed", broadcastId: failed?.id }, { status: 502 });
    }
  }

  const { data: broadcast, error } = await service.from("live_broadcasts").insert({
    club_id: clubId,
    created_by: session.user.id,
    type,
    title,
    description,
    performer_name: performerName,
    event_name: eventName,
    poster_url: posterUrl,
    status,
    scheduled_start_at: scheduledStart?.toISOString() ?? null,
    scheduled_end_at: scheduledEnd?.toISOString() ?? null,
    provider_input_id: providerInputId,
    provider_playback_id: providerPlaybackId,
    rights_acknowledged: true,
    privacy_acknowledged: true,
  }).select("id, status").single();
  if (error) {
    if (providerInputId) {
      try {
        const { deleteLiveInput } = await import("@/lib/cloudflare-stream");
        await deleteLiveInput(providerInputId);
      } catch {}
    }
    return NextResponse.json({ error: "Could not create broadcast" }, { status: 500 });
  }
  return NextResponse.json({ broadcast }, { status: 201 });
}
