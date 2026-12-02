import { createClient } from "@/lib/supabase/server";
import { isOpenNow } from "@/lib/hours";
import type { Club } from "@/lib/types";

export type SearchParams = {
  q?: string;
  city?: string;
  province?: string;
  open_now?: string;
};

export async function enrichClubEngagement(
  supabase: Awaited<ReturnType<typeof createClient>>,
  clubs: Club[],
) {
  if (!clubs.length) return clubs;

  const clubIds = clubs.map((club) => club.id);
  const [{ data: viewRows }, { data: likeRows }] = await Promise.all([
    supabase.from("club_profile_views").select("club_id").in("club_id", clubIds),
    supabase.from("favorites").select("club_id").in("club_id", clubIds),
  ]);

  const viewCounts = new Map<string, number>();
  const likeCounts = new Map<string, number>();

  for (const row of viewRows ?? []) {
    viewCounts.set(row.club_id, (viewCounts.get(row.club_id) ?? 0) + 1);
  }
  for (const row of likeRows ?? []) {
    likeCounts.set(row.club_id, (likeCounts.get(row.club_id) ?? 0) + 1);
  }

  return clubs.map((club) => ({
    ...club,
    view_count: viewCounts.get(club.id) ?? 0,
    like_count: likeCounts.get(club.id) ?? 0,
  }));
}

export async function searchClubs(params: SearchParams) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return [] as Club[];
  const supabase = await createClient();
  let query = supabase.from("clubs").select("*").eq("status", "active").order("is_featured", { ascending: false });

  if (params.q) {
    const term = params.q.replace(/[%_,]/g, " ").trim();
    if (term) {
      query = query.or(`company_name.ilike.%${term}%,city.ilike.%${term}%,address.ilike.%${term}%,description.ilike.%${term}%`);
    }
  }
  if (params.city) query = query.ilike("city", `%${params.city}%`);
  if (params.province) query = query.eq("province", params.province);

  const { data, error } = await query;
  if (error) {
    console.error(error);
    return [] as Club[];
  }
  let clubs = (data ?? []) as Club[];
  if (params.open_now === "1") {
    clubs = clubs.filter((c) => isOpenNow(c.working_hours));
  }
  return enrichClubEngagement(supabase, clubs);
}

export async function getFeaturedClubs() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return [] as Club[];
  const supabase = await createClient();
  const { data } = await supabase
    .from("clubs")
    .select("*")
    .eq("status", "active")
    .eq("is_featured", true)
    .order("updated_at", { ascending: false })
    .limit(8);
  if (data?.length) return enrichClubEngagement(supabase, data as Club[]);
  const fallback = await supabase
    .from("clubs")
    .select("*")
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(6);
  return enrichClubEngagement(supabase, (fallback.data ?? []) as Club[]);
}

export async function getFavoriteIds(userId?: string | null) {
  if (!userId) return [] as string[];
  const supabase = await createClient();
  const { data } = await supabase.from("favorites").select("club_id").eq("user_id", userId);
  return (data ?? []).map((r) => r.club_id as string);
}
