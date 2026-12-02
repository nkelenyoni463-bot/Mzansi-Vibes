import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { user, supabase, profile } = await getSessionUser();
  if (!user || !supabase) return NextResponse.json({ error: "Sign in to comment." }, { status: 401 });

  const body = await request.json() as { body?: unknown };
  const text = typeof body.body === "string" ? body.body.trim() : "";
  if (text.length < 1 || text.length > 500) {
    return NextResponse.json({ error: "Comments must be between 1 and 500 characters." }, { status: 400 });
  }

  const authorName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ").trim()
    || profile?.email?.split("@")[0]
    || "Ziyawa member";

  const { data, error } = await supabase
    .from("club_comments")
    .insert({ club_id: id, user_id: user.id, author_name: authorName, body: text })
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ comment: data });
}
