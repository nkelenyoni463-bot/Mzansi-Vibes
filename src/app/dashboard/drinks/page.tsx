import { redirect } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { ManageVenueDrinks } from "@/components/owner/manage-venue-drinks";
import type { VenueDrink } from "@/lib/types";

export default async function ManageDrinksPage() {
  const { user, profile, supabase } = await getSessionUser();
  if (!user || !supabase) redirect("/login?next=/dashboard/drinks");
  if (profile?.role !== "club_owner") redirect(profile?.role === "admin" ? "/admin" : "/");

  const { data: club } = await supabase.from("clubs").select("id").eq("owner_id", user.id).maybeSingle();
  if (!club) redirect("/register/owner");
  const { data: drinks, error } = await supabase
    .from("venue_drinks")
    .select("*")
    .eq("club_id", club.id)
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-5">
      {error ? (
        <div role="alert" className="rounded-2xl border border-red-500/30 p-5 text-sm text-red-200">
          Could not load the drinks menu: {error.message}. Apply the latest Supabase migration, then reload this page.
          <div className="mt-3"><Link href="/dashboard" className="underline">Return to dashboard</Link></div>
        </div>
      ) : <ManageVenueDrinks initialDrinks={(drinks ?? []) as VenueDrink[]} />}
    </div>
  );
}
