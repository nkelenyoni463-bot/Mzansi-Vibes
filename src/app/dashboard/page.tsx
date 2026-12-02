import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { OwnerDashboard } from "@/components/owner/owner-dashboard";
import type { Club, FoodMenuItem, GalleryImage, Payment, Subscription } from "@/lib/types";

export default async function DashboardPage() {
  const { user, profile, supabase } = await getSessionUser();
  if (!user || !supabase) redirect("/login?next=/dashboard");
  if (profile?.role === "admin") redirect("/admin");
  if (profile?.role !== "club_owner") redirect("/");

  const { data: club } = await supabase.from("clubs").select("*").eq("owner_id", user.id).maybeSingle();
  if (!club) redirect("/register/owner");

  const [{ data: food }, { data: gallery }, { data: subs }, { data: payments }] = await Promise.all([
    supabase.from("food_menu_items").select("*").eq("club_id", club.id).order("sort_order"),
    supabase.from("club_gallery").select("*").eq("club_id", club.id).order("sort_order"),
    supabase.from("subscriptions").select("*").eq("club_id", club.id).maybeSingle(),
    supabase.from("payments").select("*").eq("club_id", club.id).order("payment_date", { ascending: false }),
  ]);

  return (
    <OwnerDashboard
      club={club as Club}
      food={(food ?? []) as FoodMenuItem[]}
      gallery={(gallery ?? []) as GalleryImage[]}
      subscription={(subs as Subscription) ?? null}
      payments={(payments ?? []) as Payment[]}
    />
  );
}
