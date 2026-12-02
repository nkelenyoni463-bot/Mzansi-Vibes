import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const { user, supabase } = await getSessionUser();
  if (!user || !supabase) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { clubId } = await request.json();
  const { data: club } = await supabase.from("clubs").select("id").eq("id", clubId).eq("owner_id", user.id).maybeSingle();
  if (!club) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const admin = createServiceClient();
  await admin.from("subscriptions").update({ status: "canceled" }).eq("club_id", clubId);
  return NextResponse.json({
    ok: true,
    message: "Subscription will deactivate at the end of the current billing period.",
  });
}
