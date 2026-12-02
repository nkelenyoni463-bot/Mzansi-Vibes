import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { ClubGrid } from "@/components/clubs/club-grid";
import type { Club } from "@/lib/types";
import { enrichClubEngagement } from "@/lib/clubs";

export default async function FavoritesPage() {
  const { user, supabase } = await getSessionUser();
  if (!user || !supabase) redirect("/login?next=/favorites");
  const { data } = await supabase
    .from("favorites")
    .select("club_id, clubs(*)")
    .eq("user_id", user.id);
  const clubs = await enrichClubEngagement(supabase, ((data ?? [])
    .map((row) => (row as { clubs: Club | Club[] | null }).clubs)
    .flat()
    .filter(Boolean) as Club[])
    .filter((c) => c.status === "active"));

  return (
    <div className="space-y-6">
      <h1 className="font-[family-name:var(--font-display)] text-3xl">My favorites</h1>
      <ClubGrid clubs={clubs} favoriteIds={clubs.map((c) => c.id)} signedIn />
    </div>
  );
}
