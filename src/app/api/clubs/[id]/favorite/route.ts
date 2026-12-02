import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, supabase } = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!supabase) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { error } = await supabase.from("favorites").upsert({ user_id: user.id, club_id: id });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ favorited: true });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, supabase } = await getSessionUser();
  if (!user || !supabase) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await supabase.from("favorites").delete().eq("user_id", user.id).eq("club_id", id);
  return NextResponse.json({ favorited: false });
}
