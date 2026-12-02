import { SearchFilters } from "@/components/clubs/search-filters";
import { ClubGrid } from "@/components/clubs/club-grid";
import { getFavoriteIds, getFeaturedClubs } from "@/lib/clubs";
import { getSessionUser } from "@/lib/auth";
import Link from "next/link";
import Image from "next/image";
import { CalendarDays, Sofa } from "lucide-react";
import { Suspense } from "react";

export default async function HomePage() {
  const { user } = await getSessionUser();
  const [clubs, favoriteIds] = await Promise.all([getFeaturedClubs(), getFavoriteIds(user?.id)]);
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
