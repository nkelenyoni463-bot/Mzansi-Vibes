import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Wine } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { DrinkCards } from "@/components/drinks/drink-cards";
import type { Club, VenueDrink } from "@/lib/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ClubDrinksPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, supabase: sessionClient } = await getSessionUser();
  const supabase = sessionClient ?? await createClient();
  const { data: club } = await supabase.from("clubs").select("*").eq("id", id).maybeSingle();
  if (!club || (club.status !== "active" && club.owner_id !== user?.id)) notFound();

  const { data, error } = await supabase
    .from("venue_drinks")
    .select("*, clubs(id, company_name, city)")
    .eq("club_id", id)
    .order("name");
  const venue = club as Club;

  return (
    <article className="space-y-6">
      <header className="relative min-h-72 overflow-hidden rounded-3xl border border-[var(--gold-border)] bg-[#111]">
        {venue.cover_image_url && <Image src={venue.cover_image_url} alt="" fill priority unoptimized className="object-cover opacity-50" />}
        <div className="absolute inset-0 bg-gradient-to-r from-black via-black/80 to-black/20" />
        <div className="relative flex min-h-72 max-w-2xl flex-col items-start justify-end gap-3 p-6 sm:p-9">
          <Link href={`/clubs/${venue.id}`} className="inline-flex items-center gap-2 text-sm text-[var(--gold)]">
            <ArrowLeft aria-hidden className="h-4 w-4" /> Back to {venue.company_name}
          </Link>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[var(--gold)]"><Wine aria-hidden className="h-4 w-4" /> Venue menu</p>
          <h1 className="text-4xl font-bold text-white sm:text-5xl">Drinks at {venue.company_name}</h1>
          <p className="text-sm text-zinc-300">{venue.city}</p>
        </div>
      </header>
      {error ? (
        <p role="alert" className="rounded-xl border border-red-500/30 p-4 text-sm text-red-200">Could not load this drinks menu: {error.message}</p>
      ) : <DrinkCards drinks={(data ?? []) as VenueDrink[]} />}
      <p className="text-xs text-zinc-500">Prices and availability are managed by the venue. ZIYAWA does not sell or deliver alcohol.</p>
    </article>
  );
}
