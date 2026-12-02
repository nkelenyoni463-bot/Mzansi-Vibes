import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, supabase } = await getSessionUser();
  if (!user || !supabase) {
    return NextResponse.json({ error: "Sign in to rate this venue." }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json() as { rating?: unknown };
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return NextResponse.json({ error: "Choose a rating from 1 to 5 stars." }, { status: 400 });
  }

  const { data: club, error: clubError } = await supabase
    .from("clubs")
    .select("id")
    .eq("id", id)
    .eq("status", "active")
    .maybeSingle();
  if (clubError) return NextResponse.json({ error: clubError.message }, { status: 400 });
  if (!club) return NextResponse.json({ error: "This venue is not accepting ratings." }, { status: 404 });

  const { error } = await supabase.from("club_ratings").upsert(
    { club_id: id, user_id: user.id, rating },
    { onConflict: "club_id,user_id" },
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
