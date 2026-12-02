import { SearchFilters } from "@/components/clubs/search-filters";
import { ClubGrid } from "@/components/clubs/club-grid";
import { getFavoriteIds, getFeaturedClubs } from "@/lib/clubs";
import { getSessionUser } from "@/lib/auth";
import Link from "next/link";
import Image from "next/image";
import { CalendarDays, Sofa } from "lucide-react";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const { user } = await getSessionUser();
  const [clubs, favoriteIds] = await Promise.all([getFeaturedClubs(), getFavoriteIds(user?.id)]);
  const liveClient = await createClient();
  const { data: liveBroadcasts } = await liveClient
    .from("live_public_broadcasts")
    .select("id, title, type, poster_url, club_id, club_name, city, club_cover_image_url")
    .in("status", ["LIVE", "RECONNECTING"])
    .order("started_at", { ascending: false })
    .limit(6);
  return (
    <div className="home-page">
      <section className="home-hero" aria-label="Search venues">
        <div className="home-hero-content">
          <div className="home-hero-visual">
            <Image
              className="home-hero-banner"
              src="/mzansi-vibes-drinks-skyline-energy.png"
              alt="Mzansi Vibes - Find Your Vibe. Anywhere in Mzansi."
              width={1152}
              height={768}
              priority
            />
            <div className="home-search">
              <Suspense>
                <SearchFilters compact />
              </Suspense>
            </div>
          </div>
        </div>
      </section>

      <nav className="home-categories" aria-label="Explore nightlife">
        <Link href="/events">
          <Sofa aria-hidden />
          <strong>Lounge &amp; Shisanyama</strong>
          <span>Relax · Chill · Connect</span>
        </Link>
        <Link href="/search">
          <CalendarDays aria-hidden />
          <strong>Events</strong>
          <span>Parties · Gigs · Festivals</span>
        </Link>
      </nav>

      <section id="featured" className="home-featured">
        <div className="home-section-heading">
          <h2><span />Featured venues</h2>
          <Link href="/search">View all <span aria-hidden>→</span></Link>
        </div>
        <ClubGrid clubs={clubs} favoriteIds={favoriteIds} signedIn={!!user} className="home-club-grid" />
      </section>

      <section className="home-live" id="live">
        <div className="home-section-heading">
          <h2><span />ZIYAWA LIVE</h2>
          <Link href="/live">View live <span aria-hidden>→</span></Link>
        </div>
        {liveBroadcasts && liveBroadcasts.length > 0 ? (
          <div className="live-grid">
            {liveBroadcasts.map((broadcast) => {
              const poster = broadcast.poster_url || broadcast.club_cover_image_url;
              return (
                <article className="live-card" key={broadcast.id}>
                  <Link href={`/live/${broadcast.id}`} className="live-card-media">
                    {poster ? <img src={poster} alt="" /> : <div className="live-card-fallback" />}
                    <span className="live-badge">LIVE</span>
                  </Link>
                  <div className="live-card-body">
                    <p className="live-card-type">{broadcast.type === "VENUE_CAMERA" ? "Venue Camera" : "DJ & Performance"}</p>
                    <h3>{broadcast.title}</h3>
                    <p>{broadcast.club_name} · {broadcast.city}</p>
                    <Link className="live-card-action" href={`/live/${broadcast.id}`}>Watch Live</Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="live-empty">
            <p className="live-empty-kicker">NO LIVE BROADCASTS RIGHT NOW</p>
            <p>Check ZIYAWA LIVE for upcoming sessions.</p>
          </div>
        )}
      </section>

      <section className="home-promo">
        <p className="home-promo-script">More than venues...<br />It&apos;s a lifestyle!</p>
        <div className="home-promo-copy">
          <p className="home-eyebrow">Explore · Plan · Experience</p>
          <p>The best of South African nightlife, all in one place.</p>
          <div className="home-promo-actions">
            <Link href="/register/owner">List your venue</Link>
            <Link href="/register">Join free</Link>
          </div>
        </div>
        <Link href="/register/owner" aria-label="List your venue">
          <span aria-hidden>➜</span>
        </Link>
      </section>
    </div>
  );
}
