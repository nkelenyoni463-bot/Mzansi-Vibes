import { Suspense } from "react";
import { ClubGrid } from "@/components/clubs/club-grid";
import { SearchFilters } from "@/components/clubs/search-filters";
import { getFavoriteIds, searchClubs } from "@/lib/clubs";
import { getSessionUser } from "@/lib/auth";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const params = {
    q: typeof sp.q === "string" ? sp.q : undefined,
    city: typeof sp.city === "string" ? sp.city : undefined,
    province: typeof sp.province === "string" ? sp.province : undefined,
    open_now: typeof sp.open_now === "string" ? sp.open_now : undefined,
  };
  const { user } = await getSessionUser();
  const [clubs, favoriteIds] = await Promise.all([searchClubs(params), getFavoriteIds(user?.id)]);

  return (
    <div className="space-y-8">
      <h1 className="font-[family-name:var(--font-display)] text-3xl">Search clubs</h1>
      <Suspense>
        <SearchFilters />
      </Suspense>
      <p className="text-sm text-zinc-400">{clubs.length} result{clubs.length === 1 ? "" : "s"}</p>
      <ClubGrid clubs={clubs} favoriteIds={favoriteIds} signedIn={!!user} />
    </div>
  );
}
