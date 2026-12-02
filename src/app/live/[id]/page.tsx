import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { liveHlsUrl } from "@/lib/live";
import { LivePlayer } from "@/components/live/live-player";
import { ReportStream } from "@/components/live/report-stream";
import type { LiveBroadcast } from "@/lib/types";

export const revalidate = 10;

export default async function WatchLivePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const service = await createClient();
  const { data } = await service
    .from("live_public_broadcasts")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const broadcast = data as LiveBroadcast;
  const publicStatus = ["LIVE", "RECONNECTING", "SCHEDULED"].includes(broadcast.status);
  if (!publicStatus) notFound();
  const url = broadcast.status === "LIVE" ? liveHlsUrl(broadcast.provider_playback_id) : null;

  return (
    <div className="live-watch">
      {broadcast.status === "LIVE" ? (
        <LivePlayer url={url} poster={broadcast.poster_url || broadcast.club_cover_image_url || null} title={broadcast.title} />
      ) : broadcast.status === "RECONNECTING" ? (
        <div className="live-watch-state">Broadcast is reconnecting. Please keep this page open.</div>
      ) : (
        <div className="live-watch-state">
          <strong>UPCOMING</strong>
          <p>{broadcast.scheduled_start_at ? new Date(broadcast.scheduled_start_at).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg" }) : "Schedule to be confirmed"}</p>
        </div>
      )}
      <div className="live-watch-details">
        <div>
          <p className="live-card-type">{broadcast.type === "VENUE_CAMERA" ? "Venue Camera" : "DJ & Performance"}</p>
          <h1>{broadcast.title}</h1>
          {broadcast.description && <p>{broadcast.description}</p>}
          {broadcast.performer_name && <p><strong>Performer:</strong> {broadcast.performer_name}</p>}
          {broadcast.event_name && <p><strong>Event:</strong> {broadcast.event_name}</p>}
          <p>{club?.company_name} · {club?.address}, {club?.city}</p>
        </div>
        <div className="live-watch-actions">
          {broadcast.club_id && <Link href={`/clubs/${broadcast.club_id}`}>View venue</Link>}
          <Link href="/live">More live broadcasts</Link>
          <ReportStream broadcastId={broadcast.id} />
        </div>
      </div>
    </div>
  );
}
