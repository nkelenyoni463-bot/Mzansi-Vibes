import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSessionUser } from "@/lib/auth";

export async function requireOwnerClub(): Promise<
  | { ok: true; supabase: SupabaseClient; clubId: string; userId: string }
  | { ok: false; response: NextResponse }
> {
  const session = await getSessionUser();
  if (!session.user || !session.supabase || session.profile?.role !== "club_owner") {
    return { ok: false, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  const { data: club } = await session.supabase.from("clubs").select("id").eq("owner_id", session.user.id).maybeSingle();
  if (!club) {
    return { ok: false, response: NextResponse.json({ error: "No club" }, { status: 404 }) };
  }
  return { ok: true, supabase: session.supabase, clubId: club.id as string, userId: session.user.id };
}
