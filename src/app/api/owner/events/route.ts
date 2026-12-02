import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getSouthAfricanDate, isValidEventDate } from "@/lib/events";

const posterExtensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const maxPosterSize = 8 * 1024 * 1024;

async function getOwnerClub(userId: string, supabase: NonNullable<Awaited<ReturnType<typeof getSessionUser>>["supabase"]>) {
  const { data: club, error } = await supabase
    .from("clubs")
    .select("id")
    .eq("owner_id", userId)
    .maybeSingle();
  if (error) return { club: null, error };
  return { club, error: null };
}

export async function GET() {
  const { user, profile, supabase } = await getSessionUser();
  if (!user || !supabase || profile?.role !== "club_owner") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { club, error: clubError } = await getOwnerClub(user.id, supabase);
  if (clubError) return NextResponse.json({ error: clubError.message }, { status: 500 });
  if (!club) return NextResponse.json({ error: "No club" }, { status: 404 });

  const today = getSouthAfricanDate();
  const selection = "id, club_id, created_by, title, description, event_date, event_time, poster_url, created_at";
  const [currentEvents, pastEvents, pastCount] = await Promise.all([
    supabase
      .from("club_events")
      .select(selection)
      .eq("club_id", club.id)
      .gte("event_date", today)
      .order("event_date", { ascending: true })
      .order("event_time", { ascending: true, nullsFirst: false })
      .limit(200),
    supabase
      .from("club_events")
      .select(selection)
      .eq("club_id", club.id)
      .lt("event_date", today)
      .order("event_date", { ascending: false })
      .order("event_time", { ascending: false, nullsFirst: false })
      .limit(3),
    supabase
      .from("club_events")
      .select("id", { count: "exact", head: true })
      .eq("club_id", club.id)
      .lt("event_date", today),
  ]);
  if (currentEvents.error) return NextResponse.json({ error: currentEvents.error.message }, { status: 500 });
  if (pastEvents.error) return NextResponse.json({ error: pastEvents.error.message }, { status: 500 });
  if (pastCount.error) return NextResponse.json({ error: pastCount.error.message }, { status: 500 });

  return NextResponse.json({
    events: [...(currentEvents.data ?? []), ...(pastEvents.data ?? [])],
    pastEventCount: pastCount.count ?? 0,
  });
}

export async function POST(request: Request) {
  const { user, profile, supabase } = await getSessionUser();
  if (!user || !supabase || profile?.role !== "club_owner") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { club, error: clubError } = await getOwnerClub(user.id, supabase);
  if (clubError) return NextResponse.json({ error: clubError.message }, { status: 500 });
  if (!club) return NextResponse.json({ error: "No club" }, { status: 404 });

  const form = await request.formData();
  const title = String(form.get("title") ?? "").trim();
  const description = String(form.get("description") ?? "").trim();
  const eventDate = String(form.get("eventDate") ?? "");
  const eventTime = String(form.get("eventTime") ?? "");
  if (title.length < 3 || title.length > 120) {
    return NextResponse.json({ error: "Event title must be between 3 and 120 characters" }, { status: 400 });
  }
  if (description.length > 2000) {
    return NextResponse.json({ error: "Event description must be 2000 characters or fewer" }, { status: 400 });
  }
  if (!isValidEventDate(eventDate)) {
    return NextResponse.json({ error: "Choose a valid event date" }, { status: 400 });
  }
  if (eventTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(eventTime)) {
    return NextResponse.json({ error: "Choose a valid event start time" }, { status: 400 });
  }

  const posterValue = form.get("poster");
  let poster: File | null = null;
  if (posterValue instanceof File && posterValue.size > 0) {
    poster = posterValue;
    if (!posterExtensions[poster.type]) {
      return NextResponse.json({ error: "Poster must be a JPEG, PNG, or WebP image" }, { status: 400 });
    }
    if (poster.size > maxPosterSize) {
      return NextResponse.json({ error: "Poster must be 8 MB or smaller" }, { status: 400 });
    }
  } else if (posterValue !== null && !(posterValue instanceof File)) {
    return NextResponse.json({ error: "Invalid poster file" }, { status: 400 });
  }

  const today = getSouthAfricanDate();
  if (eventDate < today) {
    const { count, error } = await supabase
      .from("club_events")
      .select("id", { count: "exact", head: true })
      .eq("club_id", club.id)
      .lt("event_date", today);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if ((count ?? 0) >= 3) {
      return NextResponse.json({ error: "This venue already has three past events. Remove one before posting another." }, { status: 409 });
    }
  }

  let posterPath: string | null = null;
  let posterUrl: string | null = null;
  if (poster) {
    posterPath = `${club.id}/events/${crypto.randomUUID()}.${posterExtensions[poster.type]}`;
    const { error } = await supabase.storage.from("club-media").upload(posterPath, poster, {
      contentType: poster.type,
      upsert: false,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    posterUrl = supabase.storage.from("club-media").getPublicUrl(posterPath).data.publicUrl;
  }

  const { data: event, error } = await supabase
    .from("club_events")
    .insert({
      club_id: club.id,
      created_by: user.id,
      title,
      description: description || null,
      event_date: eventDate,
      event_time: eventTime || null,
      poster_url: posterUrl,
    })
    .select("id, club_id, created_by, title, description, event_date, event_time, poster_url, created_at")
    .single();
  if (error) {
    if (posterPath) {
      const { error: cleanupError } = await supabase.storage.from("club-media").remove([posterPath]);
      if (cleanupError) console.error("Could not remove poster after event creation failed", cleanupError);
    }
    return NextResponse.json({ error: error.message }, { status: error.code === "23514" ? 409 : 400 });
  }

  return NextResponse.json({ event }, { status: 201 });
}

export async function DELETE(request: Request) {
  const { user, profile, supabase } = await getSessionUser();
  if (!user || !supabase || profile?.role !== "club_owner") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body.id !== "string") {
    return NextResponse.json({ error: "Event ID is required" }, { status: 400 });
  }

  const { club, error: clubError } = await getOwnerClub(user.id, supabase);
  if (clubError) return NextResponse.json({ error: clubError.message }, { status: 500 });
  if (!club) return NextResponse.json({ error: "No club" }, { status: 404 });

  const { data: event, error: eventError } = await supabase
    .from("club_events")
    .select("id, poster_url")
    .eq("id", body.id)
    .eq("club_id", club.id)
    .maybeSingle();
  if (eventError) return NextResponse.json({ error: eventError.message }, { status: 500 });
  if (!event) return NextResponse.json({ error: "Event not found" }, { status: 404 });

  const { error } = await supabase.from("club_events").delete().eq("id", event.id).eq("club_id", club.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const storageMarker = "/storage/v1/object/public/club-media/";
  const markerIndex = event.poster_url?.indexOf(storageMarker) ?? -1;
  if (markerIndex >= 0 && event.poster_url) {
    const objectPath = decodeURIComponent(event.poster_url.slice(markerIndex + storageMarker.length).split("?")[0]);
    const { error: storageError } = await supabase.storage.from("club-media").remove([objectPath]);
    if (storageError) {
      console.error("Event deleted but poster cleanup failed", storageError);
      return NextResponse.json({ error: "Event deleted, but its poster could not be removed" }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true });
}
