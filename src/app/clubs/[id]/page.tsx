import { notFound } from "next/navigation";
import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { Gallery } from "@/components/clubs/gallery";
import { ClubRating } from "@/components/clubs/club-rating";
import { VenueMap } from "@/components/clubs/venue-map";
import { ClubEngagement } from "@/components/clubs/club-engagement";
import { ClubComments } from "@/components/clubs/club-comments";
import { Badge } from "@/components/ui/badge";
import { formatRand } from "@/lib/utils";
import { hoursSummary, isOpenNow } from "@/lib/hours";
import { WEEKDAY_LABELS, WEEKDAYS } from "@/lib/constants";
import { Clock3, Crown, Info, MapPin, Utensils, Images, House, MapPinned, Mic2, Star, MessageCircle, Wine } from "lucide-react";
import type { Club, FoodMenuItem, GalleryImage } from "@/lib/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("clubs").select("company_name, city, province, description").eq("id", id).maybeSingle();
  if (!data) return { title: "Club" };
  return {
    title: `${data.company_name} · ${data.city}`,
    description: data.description || `${data.company_name} in ${data.city}, ${data.province}`,
  };
}

export default async function ClubPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, supabase: sessionClient } = await getSessionUser();
  const supabase = sessionClient ?? (await createClient());
  const { data: club } = await supabase.from("clubs").select("*").eq("id", id).maybeSingle();
  if (!club || (club.status !== "active" && club.owner_id !== user?.id)) notFound();

  const [
    { data: food },
    { data: gallery },
    { data: fav },
    { data: ratingSummary },
    { data: myRating },
    { count: likeCount },
    { count: commentCount },
    { count: shareCount },
    { count: viewerCount },
    { data: comments },
  ] = await Promise.all([
    supabase.from("food_menu_items").select("*").eq("club_id", id).order("sort_order"),
    supabase.from("club_gallery").select("*").eq("club_id", id).order("sort_order"),
    user
      ? supabase.from("favorites").select("club_id").eq("user_id", user.id).eq("club_id", id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("club_rating_summaries").select("average_rating, rating_count").eq("club_id", id).maybeSingle(),
    user
      ? supabase.from("club_ratings").select("rating").eq("user_id", user.id).eq("club_id", id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("favorites").select("user_id", { count: "exact", head: true }).eq("club_id", id),
    supabase.from("club_comments").select("id", { count: "exact", head: true }).eq("club_id", id),
    supabase.from("club_shares").select("id", { count: "exact", head: true }).eq("club_id", id),
    supabase.from("club_profile_views").select("id", { count: "exact", head: true }).eq("club_id", id),
    supabase
      .from("club_comments")
      .select("id, author_name, body, created_at")
      .eq("club_id", id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const typed = club as Club;
  const { data: activeLive } = await supabase
    .from("live_public_broadcasts")
    .select("id, title")
    .eq("club_id", id)
    .in("status", ["LIVE", "RECONNECTING"])
    .maybeSingle();
  const open = isOpenNow(typed.working_hours);
  const socials = typed.social_links || {};
  return (
    <article className="club-profile">
      <section className="club-profile-hero">
        {typed.cover_image_url ? (
          <Image src={typed.cover_image_url} alt="" fill unoptimized className="club-profile-cover" priority />
        ) : (
          <div className="club-profile-cover club-profile-cover-fallback" />
        )}
        <div className="club-profile-hero-content">
          <p className="club-profile-breadcrumb">
            <Link href="/">Home</Link><span>/</span><Link href="/search">Lounge &amp; Shisanyama</Link><span>/</span>{typed.city}
          </p>
          <h1>{typed.company_name}</h1>
          <p className="club-profile-location">
            <MapPin aria-hidden /> {typed.address}, {typed.city}, {typed.province}
          </p>
          {typed.description && <p className="club-profile-summary">{typed.description}</p>}
          <div className="club-profile-actions">
            {activeLive && (
              <Link className="club-profile-directions" href={`/live/${activeLive.id}`}>
                <span className="live-badge">LIVE</span> {activeLive.title}
              </Link>
            )}
            <Link className="club-profile-directions" href={`/clubs/${typed.id}/directions`}>
              <MapPinned aria-hidden /> Get directions
            </Link>
            <Link className="club-profile-directions" href={`/clubs/${typed.id}/drinks`}>
              <Wine aria-hidden /> Drinks menu
            </Link>
          </div>
          <ClubEngagement
            clubId={typed.id}
            clubName={typed.company_name}
            signedIn={!!user}
            initialLiked={!!fav}
            initialLikes={likeCount ?? 0}
            initialComments={commentCount ?? 0}
            initialShares={shareCount ?? 0}
            initialViewers={viewerCount ?? 0}
          />
          <div className="club-profile-open">
            <Badge tone={open ? "green" : "muted"}>{open ? "Open tonight" : "Currently closed"}</Badge>
            <span><Clock3 aria-hidden /> Today: {hoursSummary(typed.working_hours)}</span>
          </div>
        </div>
      </section>

      <nav className="club-profile-tabs" aria-label="Venue sections">
        <a href="#overview"><House aria-hidden /> Overview</a>
        <a href="#line-up"><Mic2 aria-hidden /> Line-up</a>
        <a href="#comments"><MessageCircle aria-hidden /> Comments</a>
        <a href="#ratings"><Star aria-hidden /> Ratings</a>
        <a href="#gallery"><Images aria-hidden /> Gallery</a>
        <Link href={`/clubs/${typed.id}/drinks`}><Wine aria-hidden /> Drinks</Link>
        <a href="#food"><Utensils aria-hidden /> Food</a>
        <a href="#venue-info"><Info aria-hidden /> Info</a>
      </nav>

      <div className="club-profile-content">
        <div className="club-profile-main-column">
          <section id="overview" className="club-profile-section">
            <h2>About this venue</h2>
            <p className="whitespace-pre-wrap text-zinc-300">{typed.description || "No description yet."}</p>
          </section>
          <section id="line-up" className="club-profile-section">
            <h2><Mic2 aria-hidden /> Artist line-up</h2>
            <p className="whitespace-pre-wrap text-zinc-300">{typed.artist_lineup || "No upcoming artists listed yet."}</p>
          </section>
          <section id="comments" className="club-profile-section">
            <div className="club-profile-section-heading">
              <h2><MessageCircle aria-hidden /> Comments</h2>
              <span className="club-comment-count">{commentCount ?? 0}</span>
            </div>
            <ClubComments
              clubId={typed.id}
              signedIn={!!user}
              initialComments={(comments ?? []) as { id: string; author_name: string; body: string; created_at: string }[]}
            />
          </section>
          <section id="ratings" className="club-profile-section">
            <ClubRating
              clubId={typed.id}
              signedIn={!!user}
              initialRating={myRating?.rating ?? 0}
              averageRating={ratingSummary ? Number(ratingSummary.average_rating) : null}
              ratingCount={ratingSummary?.rating_count ?? 0}
            />
          </section>
          <section id="gallery" className="club-profile-section">
            <div className="club-profile-section-heading">
              <h2><Images aria-hidden /> Gallery</h2>
            </div>
            <Gallery images={(gallery ?? []) as GalleryImage[]} />
          </section>
          <section id="food" className="club-profile-section">
            <div className="club-profile-section-heading">
              <h2><Utensils aria-hidden /> Food</h2>
              {((food ?? []) as FoodMenuItem[]).length > 0 && (
                <Link className="club-profile-view-more" href={`/clubs/${typed.id}/food`}>
                  View more
                </Link>
              )}
            </div>
            <ul className="club-profile-menu">
              {((food ?? []) as FoodMenuItem[]).length === 0 && (
                <li className="p-4 text-zinc-400">No food menu.</li>
              )}
              {((food ?? []) as FoodMenuItem[]).map((item) => (
                <li key={item.id} className="p-4">
                  <div className="flex justify-between">
                    <span>{item.name}</span>
                    <span className="text-[var(--gold)]">{formatRand(item.price)}</span>
                  </div>
                  {item.description && <p className="text-sm text-zinc-400">{item.description}</p>}
                </li>
              ))}
            </ul>
          </section>
        </div>
        <aside id="venue-info" className="club-profile-sidebar">
          <section className="club-profile-section">
            <h2>Venue details</h2>
            <dl className="club-profile-details">
              <div><dt><MapPin aria-hidden /> Address</dt><dd>{typed.address}, {typed.city}, {typed.province}</dd></div>
              <div>
                <dt><Crown aria-hidden /> VIP</dt>
                <dd>
                  {typed.vip_available
                    ? typed.vip_price === null
                      ? "Available — contact venue for price"
                      : `Available · From ${formatRand(typed.vip_price)}`
                    : "Not available"}
                </dd>
              </div>
              <div><dt><Info aria-hidden /> Capacity</dt><dd>{typed.capacity ?? "Not listed"}</dd></div>
              <div><dt><Info aria-hidden /> Dress code</dt><dd>{typed.dress_code || "Not listed"}</dd></div>
              {typed.phone && <div><dt><Info aria-hidden /> Phone</dt><dd><a href={`tel:${typed.phone}`}>{typed.phone}</a></dd></div>}
              {typed.email && <div><dt><Info aria-hidden /> Email</dt><dd><a href={`mailto:${typed.email}`}>{typed.email}</a></dd></div>}
            </dl>
          </section>
          <section className="club-profile-section">
            <h2><Clock3 aria-hidden /> Opening hours</h2>
            <div className="club-profile-hours">
            {WEEKDAYS.map((d) => (
              <div key={d} className="flex justify-between text-zinc-300">
                <span>{WEEKDAY_LABELS[d]}</span>
                <span>{typed.working_hours?.[d] || "Closed"}</span>
              </div>
            ))}
            </div>
          </section>
          {(socials.instagram || socials.facebook || socials.tiktok || socials.website) && (
            <section className="club-profile-section">
              <h2>Follow</h2>
              <div className="club-profile-socials">
            {socials.instagram && (
              <a href={socials.instagram}>
                Instagram
              </a>
            )}
            {socials.facebook && (
              <a href={socials.facebook}>
                Facebook
              </a>
            )}
            {socials.tiktok && (
              <a href={socials.tiktok}>
                TikTok
              </a>
            )}
            {socials.website && (
              <a href={socials.website}>
                Website
              </a>
            )}
              </div>
            </section>
          )}
          <VenueMap clubId={typed.id} name={typed.company_name} address={typed.address} city={typed.city} province={typed.province} />
        </aside>
      </div>
    </article>
  );
}
