import { createClient, createServiceClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/lib/types";

export async function getSessionUser() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return { user: null, profile: null as Profile | null, supabase: null };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { user: null, profile: null as Profile | null, supabase };

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return { user, profile: profile as Profile | null, supabase };
}

export async function requireRole(roles: UserRole[]) {
  const session = await getSessionUser();
  if (!session.user || !session.profile || !roles.includes(session.profile.role)) {
    return { ...session, allowed: false as const };
  }
  return { ...session, allowed: true as const };
}

export function isAdminEmail(email: string | undefined | null) {
  if (!email) return false;
  const list = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}

export async function promoteAdminsIfNeeded(userId: string, email: string) {
  if (!isAdminEmail(email)) return;
  const admin = createServiceClient();
  await admin.from("profiles").update({ role: "admin" }).eq("id", userId);
}
