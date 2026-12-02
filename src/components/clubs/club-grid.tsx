import { ClubCard } from "./club-card";
import type { Club } from "@/lib/types";

export function ClubGrid({
  clubs,
  favoriteIds,
  signedIn,
  className = "",
}: {
  clubs: Club[];
  favoriteIds: string[];
  signedIn: boolean;
  className?: string;
}) {
  if (!clubs.length) {
    return <p className="py-16 text-center text-zinc-400">No clubs match those filters yet.</p>;
  }
  return (
    <div className={`grid gap-5 sm:grid-cols-2 lg:grid-cols-3 ${className}`}>
      {clubs.map((club) => (
        <ClubCard
          key={club.id}
          club={club}
          favorited={favoriteIds.includes(club.id)}
          signedIn={signedIn}
        />
      ))}
    </div>
  );
}
