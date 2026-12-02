import Image from "next/image";
import Link from "next/link";
import { Eye, Heart, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { FavoriteButton } from "./favorite-button";
import { isOpenNow } from "@/lib/hours";
import type { Club } from "@/lib/types";

export function ClubCard({
  club,
  favorited,
  signedIn,
}: {
  club: Club;
  favorited: boolean;
  signedIn: boolean;
}) {
  const open = isOpenNow(club.working_hours);
  return (
    <Link
      href={`/clubs/${club.id}`}
      className="group relative block overflow-hidden rounded-2xl border border-[var(--gold-border)] bg-[#111111]"
    >
      <div className="relative aspect-[4/3]">
        {club.cover_image_url ? (
          <Image
            src={club.cover_image_url}
            alt={`${club.company_name} cover`}
            fill
            unoptimized
            className="object-cover transition duration-500 group-hover:scale-105"
            sizes="(max-width: 768px) 100vw, 33vw"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-[#2a2118] to-[#0d0b09] text-[var(--gold)]">
            {club.company_name}
          </div>
        )}
        <div className="absolute left-3 top-3 flex gap-2">
          {open && <Badge tone="green">Open now</Badge>}
          {club.is_featured && <Badge>Featured</Badge>}
        </div>
        <div className="absolute right-3 top-3">
          <FavoriteButton clubId={club.id} initial={favorited} signedIn={signedIn} />
        </div>
      </div>
      <div className="p-4">
        <h3 className="font-[family-name:var(--font-display)] text-lg text-white">{club.company_name}</h3>
        <p className="mt-1 flex items-center gap-1 text-sm text-zinc-400">
          <MapPin className="h-4 w-4 text-[var(--gold)]" />
          {club.city}, {club.province}
        </p>
        <div className="club-card-engagement" aria-label="Profile engagement">
          <span><Eye aria-hidden />{club.view_count ?? 0}<span className="club-card-engagement-label">views</span></span>
          <span><Heart aria-hidden />{club.like_count ?? 0}<span className="club-card-engagement-label">likes</span></span>
        </div>
      </div>
    </Link>
  );
}
