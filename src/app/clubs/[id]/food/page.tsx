import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, Utensils } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatRand } from "@/lib/utils";
import type { Club, FoodMenuItem } from "@/lib/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ClubFoodPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, supabase: sessionClient } = await getSessionUser();
  const supabase = sessionClient ?? (await createClient());
  const [{ data: club }, { data: food }] = await Promise.all([
    supabase.from("clubs").select("*").eq("id", id).maybeSingle(),
    supabase.from("food_menu_items").select("*").eq("club_id", id).order("sort_order"),
  ]);

  if (!club || (club.status !== "active" && club.owner_id !== user?.id)) notFound();

  const venue = club as Club;
  const items = (food ?? []) as FoodMenuItem[];

  return (
    <article className="club-menu-page">
      <header className="club-menu-hero">
        {venue.food_cover_image_url || venue.cover_image_url ? (
          <Image key={venue.food_cover_image_url || venue.cover_image_url || "food-cover"} src={venue.food_cover_image_url || venue.cover_image_url || ""} alt="" fill priority unoptimized className="club-menu-hero-cover" />
        ) : (
          <div className="club-menu-hero-cover club-menu-hero-fallback" />
        )}
        <div className="club-menu-hero-shade" />
        <div className="club-menu-hero-content">
          <p className="club-profile-breadcrumb">
            <Link href="/">Home</Link><span>/</span>
            <Link href={`/clubs/${venue.id}`}>{venue.company_name}</Link><span>/</span>Food
          </p>
          <p className="club-menu-kicker"><Utensils aria-hidden /> Kitchen menu</p>
          <h1>Food at {venue.company_name}</h1>
          <p><MapPin aria-hidden /> {venue.address}, {venue.city}</p>
          <Link className="club-profile-directions" href={`/clubs/${venue.id}`}>Back to venue</Link>
        </div>
      </header>

      <section className="club-menu-section" aria-label="Food menu">
        <div className="club-menu-heading">
          <div>
            <p>From the kitchen</p>
            <h2>Food menu</h2>
          </div>
          <span>{items.length} items</span>
        </div>
        {items.length === 0 ? (
          <div className="club-menu-empty">
            <Utensils aria-hidden />
            <p>No food menu yet</p>
            <span>The kitchen menu will appear here when it is available.</span>
          </div>
        ) : (
          <div className="club-menu-grid club-food-grid">
            {items.map((item, index) => (
              <article className="club-menu-card club-food-card" key={item.id}>
                <span className="club-menu-card-number">{String(index + 1).padStart(2, "0")}</span>
                <div className="club-menu-card-icon"><Utensils aria-hidden /></div>
                <h3>{item.name}</h3>
                {item.description && <p>{item.description}</p>}
                <strong>{formatRand(item.price)}</strong>
              </article>
            ))}
          </div>
        )}
      </section>
    </article>
  );
}
