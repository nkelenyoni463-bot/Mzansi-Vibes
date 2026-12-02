import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { VenueDirectionsMap } from "@/components/clubs/venue-directions-map";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Club } from "@/lib/types";

export default async function ClubDirectionsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, supabase: sessionClient } = await getSessionUser();
  const supabase = sessionClient ?? (await createClient());
  const { data: club } = await supabase.from("clubs").select("*").eq("id", id).maybeSingle();

  if (!club || (club.status !== "active" && club.owner_id !== user?.id)) notFound();

  const venue = club as Club;

  return (
    <article className="directions-page">
      <header className="directions-hero">
        <p className="club-profile-breadcrumb">
          <Link href="/">Home</Link><span>/</span><Link href="/search">Lounge &amp; Shisanyama</Link>
          <span>/</span><Link href={`/clubs/${venue.id}`}>{venue.company_name}</Link><span>/</span>Get directions
        </p>
        <h1>Get Directions</h1>
        <p><MapPin aria-hidden="true" /> {venue.company_name}</p>
        <span>Find a convenient way to get to {venue.company_name} in {venue.city}.</span>
      </header>

      <div className="directions-content">
        <section className="directions-venue-card" aria-label="Venue details">
          {venue.cover_image_url ? (
            <div className="directions-venue-image">
              <Image src={venue.cover_image_url} alt={`${venue.company_name}`} fill unoptimized sizes="(max-width: 767px) 100vw, 18rem" />
            </div>
          ) : (
            <div className="directions-venue-image directions-venue-image-fallback" />
          )}
          <div>
            <h2>{venue.company_name}</h2>
            <p><MapPin aria-hidden="true" /> {venue.address}, {venue.city}, {venue.province}</p>
            {venue.phone && <a href={`tel:${venue.phone}`}>Call venue · {venue.phone}</a>}
            <Link href={`/clubs/${venue.id}`}>View venue details</Link>
          </div>
        </section>

        <VenueDirectionsMap
          name={venue.company_name}
          address={venue.address}
          city={venue.city}
          province={venue.province}
        />
      </div>
    </article>
  );
}
