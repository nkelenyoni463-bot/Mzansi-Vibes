import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: club } = await supabase.from("clubs").select("*").eq("id", id).eq("status", "active").maybeSingle();
  if (!club) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const [{ data: food }, { data: gallery }] = await Promise.all([
    supabase.from("food_menu_items").select("*").eq("club_id", id).order("sort_order"),
    supabase.from("club_gallery").select("*").eq("club_id", id).order("sort_order"),
  ]);
  return NextResponse.json({ club, food, gallery });
}
