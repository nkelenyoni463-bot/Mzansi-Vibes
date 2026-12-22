import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { LiveManager } from "@/components/owner/live-manager";

export default async function ManageLivePage() {
  const { user, profile, supabase } = await getSessionUser();
  if (!user || !supabase) redirect("/login?next=/dashboard/live");
  if (profile?.role !== "club_owner") redirect(profile?.role === "admin" ? "/admin" : "/");
  const { data: club } = await supabase.from("clubs").select("id").eq("owner_id", user.id).maybeSingle();
  if (!club) redirect("/register/owner");

  return <LiveManager />;
}
