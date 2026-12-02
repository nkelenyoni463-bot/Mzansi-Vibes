import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { user, supabase } = await getSessionUser();
  if (!supabase) return NextResponse.json({ error: "Unavailable" }, { status: 503 });

  const body = await request.json().catch(() => ({})) as { platform?: unknown };
  const platform = typeof body.platform === "string" ? body.platform.slice(0, 30) : "link";
  const { error } = await supabase.from("club_shares").insert({
    club_id: id,
    user_id: user?.id ?? null,
    platform,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const { count } = await supabase
    .from("club_shares")
    .select("id", { count: "exact", head: true })
    .eq("club_id", id);

  return NextResponse.json({ shares: count ?? 0 });
}
