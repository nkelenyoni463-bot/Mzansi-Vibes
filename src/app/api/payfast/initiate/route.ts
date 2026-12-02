import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { buildSubscriptionPayload } from "@/lib/payfast";

export async function POST(request: Request) {
  const { user, profile, supabase } = await getSessionUser();
  if (!user || !profile || !supabase) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const clubId = body.clubId as string | undefined;
  if (!clubId) return NextResponse.json({ error: "clubId required" }, { status: 400 });

  const { data: club } = await supabase.from("clubs").select("*").eq("id", clubId).eq("owner_id", user.id).maybeSingle();
  if (!club) return NextResponse.json({ error: "Club not found" }, { status: 404 });

  try {
    const payload = buildSubscriptionPayload({
      clubId: club.id,
      ownerEmail: user.email!,
      firstName: profile.first_name || "Club",
      lastName: profile.last_name || "Owner",
      companyName: club.company_name,
    });
    return NextResponse.json(payload);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
