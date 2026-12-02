import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { user, supabase } = await getSessionUser();
  if (!supabase) return NextResponse.json({ error: "Unavailable" }, { status: 503 });

  const body = await request.json().catch(() => ({})) as { viewerKey?: unknown };
  const suppliedKey = typeof body.viewerKey === "string" ? body.viewerKey.slice(0, 80) : "";
  const viewerKey = user?.id ? `user:${user.id}` : suppliedKey ? `anon:${suppliedKey}` : null;
  if (!viewerKey) return NextResponse.json({ error: "Viewer key required" }, { status: 400 });

  await supabase.from("club_profile_views").upsert(
    { club_id: id, viewer_key: viewerKey, user_id: user?.id ?? null },
    { onConflict: "club_id,viewer_key", ignoreDuplicates: true },
  );

  const { count } = await supabase
    .from("club_profile_views")
    .select("id", { count: "exact", head: true })
    .eq("club_id", id);

  return NextResponse.json({ viewers: count ?? 0 });
}
