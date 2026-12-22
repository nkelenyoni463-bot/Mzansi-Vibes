import { NextResponse } from "next/server";
import { requireOwnerClub } from "@/lib/owner";
import { createServiceClient } from "@/lib/supabase/server";
import { createLiveInput, deleteLiveInput, disableLiveInput } from "@/lib/cloudflare-stream";
import type { LiveBroadcastStatus, LiveBroadcastType } from "@/lib/types";

const activeStatuses: LiveBroadcastStatus[] = ["SCHEDULED", "PREPARING", "READY", "LIVE", "RECONNECTING"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalText(value: unknown, maxLength: number): string | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value.trim().length > maxLength) return undefined;
  return value.trim() || null;
}

function isLiveType(value: unknown): value is LiveBroadcastType {
  return value === "VENUE_CAMERA" || value === "DJ_PERFORMANCE";
}

function toDate(value: unknown): Date | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export async function GET() {
  const ctx = await requireOwnerClub();
  if (!ctx.ok) return ctx.response;

  const { data, error } = await ctx.supabase
    .from("live_broadcasts")
    .select("*")
    .eq("club_id", ctx.clubId)
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ broadcasts: data ?? [] });
}

export async function POST(request: Request) {
  const ctx = await requireOwnerClub();
  if (!ctx.ok) return ctx.response;

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body) || !isLiveType(body.type)) {
    return NextResponse.json({ error: "Choose a valid broadcast type." }, { status: 400 });
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = optionalText(body.description, 2000);
  const performerName = optionalText(body.performer_name, 120);
  const eventName = optionalText(body.event_name, 120);
  const scheduledStart = toDate(body.scheduled_start_at);
  const scheduledEnd = toDate(body.scheduled_end_at);
  if (title.length < 3 || title.length > 120 || description === undefined || performerName === undefined || eventName === undefined) {
    return NextResponse.json({ error: "Check the broadcast title and details." }, { status: 400 });
  }
  if (scheduledStart === undefined || scheduledEnd === undefined) {
    return NextResponse.json({ error: "Enter valid broadcast start and end times." }, { status: 400 });
  }
  if (scheduledStart && scheduledStart.getTime() <= Date.now()) {
    return NextResponse.json({ error: "Scheduled start time must be in the future." }, { status: 400 });
  }
  if (scheduledEnd && (!scheduledStart || scheduledEnd <= scheduledStart)) {
    return NextResponse.json({ error: "End time must be after the scheduled start time." }, { status: 400 });
  }
  if (body.rights_acknowledged !== true || body.privacy_acknowledged !== true) {
    return NextResponse.json({ error: "Confirm your rights to stream and the privacy of people on camera." }, { status: 400 });
  }

  const service = createServiceClient();
  const { data: privilege, error: privilegeError } = await service
    .from("live_venue_privileges")
    .select("suspended")
    .eq("club_id", ctx.clubId)
    .maybeSingle();
  if (privilegeError) return NextResponse.json({ error: privilegeError.message }, { status: 500 });
  if (privilege?.suspended) {
    return NextResponse.json({ error: "Live streaming is disabled for this venue." }, { status: 403 });
  }

  const { data: existing, error: existingError } = await service
    .from("live_broadcasts")
    .select("id")
    .eq("club_id", ctx.clubId)
    .in("status", activeStatuses)
    .maybeSingle();
  if (existingError) return NextResponse.json({ error: existingError.message }, { status: 500 });
  if (existing) {
    return NextResponse.json({ error: "This venue already has an active or scheduled broadcast." }, { status: 409 });
  }

  let input: Awaited<ReturnType<typeof createLiveInput>>;
  try {
    input = await createLiveInput(title);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not create a Cloudflare live input." },
      { status: 502 },
    );
  }

  const { data: broadcast, error } = await service
    .from("live_broadcasts")
    .insert({
      club_id: ctx.clubId,
      created_by: ctx.userId,
      type: body.type,
      title,
      description,
      performer_name: performerName,
      event_name: eventName,
      status: scheduledStart ? "SCHEDULED" : "PREPARING",
      scheduled_start_at: scheduledStart?.toISOString() ?? null,
      scheduled_end_at: scheduledEnd?.toISOString() ?? null,
      provider: "cloudflare",
      provider_input_id: input.uid,
      provider_playback_id: input.uid,
      rights_acknowledged: true,
      privacy_acknowledged: true,
    })
    .select("*")
    .single();

  if (error) {
    try {
      await deleteLiveInput(input.uid);
    } catch (cleanupError) {
      console.error("Could not remove Cloudflare input after broadcast creation failed", cleanupError);
    }
    return NextResponse.json({ error: error.message }, { status: error.code === "23505" ? 409 : 400 });
  }

  return NextResponse.json({ broadcast }, { status: 201 });
}

export async function PATCH(request: Request) {
  const ctx = await requireOwnerClub();
  if (!ctx.ok) return ctx.response;

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body) || typeof body.id !== "string" || !body.id) {
    return NextResponse.json({ error: "Broadcast ID is required." }, { status: 400 });
  }
  if (body.status !== "LIVE" && body.status !== "ENDED") {
    return NextResponse.json({ error: "Choose a valid broadcast status." }, { status: 400 });
  }

  const service = createServiceClient();
  const { data: broadcast, error: readError } = await service
    .from("live_broadcasts")
    .select("id, status, provider_input_id, started_at")
    .eq("id", body.id)
    .eq("club_id", ctx.clubId)
    .maybeSingle();
  if (readError) return NextResponse.json({ error: readError.message }, { status: 500 });
  if (!broadcast) return NextResponse.json({ error: "Broadcast not found." }, { status: 404 });

  if (body.status === "LIVE") {
    if (!["PREPARING", "READY", "SCHEDULED", "RECONNECTING"].includes(broadcast.status)) {
      return NextResponse.json({ error: "This broadcast cannot be started from its current status." }, { status: 409 });
    }
  } else {
    if (!["LIVE", "RECONNECTING"].includes(broadcast.status)) {
      return NextResponse.json({ error: "Only a live broadcast can be ended." }, { status: 409 });
    }
    if (broadcast.provider_input_id) {
      try {
        await disableLiveInput(broadcast.provider_input_id);
      } catch (error) {
        return NextResponse.json(
          { error: error instanceof Error ? error.message : "Could not stop the Cloudflare live input." },
          { status: 502 },
        );
      }
    }
  }

  const now = new Date().toISOString();
  const changes =
    body.status === "LIVE"
      ? { status: "LIVE", started_at: broadcast.started_at ?? now }
      : { status: "ENDED", ended_at: now };
  const { data: updated, error } = await service
    .from("live_broadcasts")
    .update(changes)
    .eq("id", broadcast.id)
    .eq("club_id", ctx.clubId)
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ broadcast: updated });
}

export async function DELETE(request: Request) {
  const ctx = await requireOwnerClub();
  if (!ctx.ok) return ctx.response;

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body) || typeof body.id !== "string" || !body.id) {
    return NextResponse.json({ error: "Broadcast ID is required." }, { status: 400 });
  }

  const service = createServiceClient();
  const { data: broadcast, error: readError } = await service
    .from("live_broadcasts")
    .select("id, status, provider_input_id")
    .eq("id", body.id)
    .eq("club_id", ctx.clubId)
    .maybeSingle();
  if (readError) return NextResponse.json({ error: readError.message }, { status: 500 });
  if (!broadcast) return NextResponse.json({ error: "Broadcast not found." }, { status: 404 });
  if (["LIVE", "RECONNECTING", "ENDED"].includes(broadcast.status)) {
    return NextResponse.json({ error: "Live or completed broadcasts cannot be deleted here." }, { status: 409 });
  }

  if (broadcast.provider_input_id) {
    try {
      await deleteLiveInput(broadcast.provider_input_id);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Could not remove the Cloudflare live input." },
        { status: 502 },
      );
    }
  }
  const { error } = await service
    .from("live_broadcasts")
    .delete()
    .eq("id", broadcast.id)
    .eq("club_id", ctx.clubId);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
