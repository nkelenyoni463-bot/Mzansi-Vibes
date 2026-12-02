import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { LiveBroadcast } from "@/lib/types";

export const revalidate = 15;

export default async function LivePage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const params = await searchParams;
  const service = await createClient();
  const [liveResult, upcomingResult] = await Promise.all([
    service.from("live_public_broadcasts").select("*")
      .in("status", ["LIVE", "RECONNECTING"]).order("started_at", { ascending: false }).limit(24),
    service.from("live_public_broadcasts").select("*")
      .eq("status", "SCHEDULED").order("scheduled_start_at").limit(12),
  ]);
  let live = (liveResult.data ?? []) as LiveBroadcast[];
  if (params.type === "VENUE_CAMERA") live = live.filter((item) => item.type === "VENUE_CAMERA");
  if (params.type === "DJ_PERFORMANCE") live = live.filter((item) => item.type === "DJ_PERFORMANCE");
  const upcoming = (upcomingResult.data ?? []) as LiveBroadcast[];

  return (
    <div className="live-page">
      <header className="live-page-header">
        <p className="live-eyebrow"><span /> ZIYAWA LIVE</p>
        <h1>Live tonight</h1>
        <p>Real moments from South African venues.</p>
      </header>
      <nav className="live-filter" aria-label="Broadcast filters">
        <Link href="/live" className={!params.type ? "is-active" : ""}>All Live</Link>
        <Link href="/live?type=VENUE_CAMERA" className={params.type === "VENUE_CAMERA" ? "is-active" : ""}>Venue Cameras</Link>
        <Link href="/live?type=DJ_PERFORMANCE" className={params.type === "DJ_PERFORMANCE" ? "is-active" : ""}>DJs &amp; Performances</Link>
      </nav>
      {live.length === 0 ? (
        <section className="live-empty">
          <p className="live-empty-kicker">NO LIVE BROADCASTS RIGHT NOW</p>
          <h2>The night is setting up</h2>
          <p>Upcoming venue sessions will appear here.</p>
        </section>
      ) : (
        <div className="live-grid">
          {live.map((broadcast) => (
            <LiveCard key={broadcast.id} broadcast={broadcast} live />
          ))}
        </div>
      )}
      {upcoming.length > 0 && (
        <section className="live-upcoming">
          <h2>Upcoming</h2>
          <div className="live-grid">
            {upcoming.map((broadcast) => <LiveCard key={broadcast.id} broadcast={broadcast} />)}
          </div>
        </section>
      )}
    </div>
  );
}

function LiveCard({ broadcast, live = false }: { broadcast: LiveBroadcast; live?: boolean }) {
  const poster = broadcast.poster_url || broadcast.club_cover_image_url;
  const start = broadcast.status === "SCHEDULED"
    ? broadcast.scheduled_start_at
    : broadcast.started_at;
  return (
    <article className="live-card">
      <Link href={live ? `/live/${broadcast.id}` : `/clubs/${club?.id}`} className="live-card-media">
        {poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={poster} alt="" />
        ) : <div className="live-card-fallback" />}
        <span className={live ? "live-badge" : "upcoming-badge"}>{live ? "LIVE" : "UPCOMING"}</span>
      </Link>
      <div className="live-card-body">
        <p className="live-card-type">{broadcast.type === "VENUE_CAMERA" ? "Venue Camera" : "DJ & Performance"}</p>
        <h3>{broadcast.title}</h3>
        <p>{broadcast.club_name} · {broadcast.city}</p>
        {start && <p className="live-card-time">{live ? "Started" : "From"} {new Date(start).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg" })}</p>}
        {live && <Link className="live-card-action" href={`/live/${broadcast.id}`}>Watch Live</Link>}
      </div>
    </article>
  );
}
