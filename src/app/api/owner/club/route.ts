import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { DEFAULT_HOURS } from "@/lib/constants";
import { slugify } from "@/lib/utils";

export async function POST(request: Request) {
  const { user, profile, supabase } = await getSessionUser();
  if (!user || !supabase || (profile?.role !== "club_owner" && profile?.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const existing = await supabase.from("clubs").select("id").eq("owner_id", user.id).maybeSingle();
  if (existing.data) return NextResponse.json({ clubId: existing.data.id });

  const body = await request.json();
  const { data, error } = await supabase
    .from("clubs")
    .insert({
      owner_id: user.id,
      company_name: body.company_name,
      slug: `${slugify(String(body.company_name || "club"))}-${crypto.randomUUID().slice(0, 8)}`,
      address: body.address,
      city: body.city,
      province: body.province,
      phone: body.phone,
      email: body.email || user.email,
      working_hours: body.working_hours || DEFAULT_HOURS,
      status: "pending_payment",
    })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ clubId: data.id });
}

export async function PUT(request: Request) {
  const { user, profile, supabase } = await getSessionUser();
  if (!user || !supabase || profile?.role !== "club_owner") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json();
  const { data: club } = await supabase
    .from("clubs")
    .select("id, vip_available, vip_price")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!club) return NextResponse.json({ error: "No club" }, { status: 404 });

  const allowed = [
    "company_name",
    "description",
    "address",
    "city",
    "province",
    "phone",
    "email",
    "working_hours",
    "capacity",
    "dress_code",
    "music_types",
    "artist_lineup",
    "cover_image_url",
    "food_cover_image_url",
    "social_links",
  ];
  const patch: Record<string, unknown> = {};
  for (const key of allowed) {
    if (key in body) patch[key] = body[key];
  }
  if ("vip_available" in body || "vip_price" in body) {
    const vipAvailable = "vip_available" in body ? body.vip_available : club.vip_available;
    if (typeof vipAvailable !== "boolean") {
      return NextResponse.json({ error: "VIP availability must be true or false" }, { status: 400 });
    }

    const rawVipPrice = "vip_price" in body ? body.vip_price : club.vip_price;
    const vipPrice =
      rawVipPrice === null || rawVipPrice === ""
        ? null
        : typeof rawVipPrice === "number" ||
            (typeof rawVipPrice === "string" && rawVipPrice.trim() !== "")
          ? Number(rawVipPrice)
          : Number.NaN;
    if (vipPrice !== null && (!Number.isFinite(vipPrice) || vipPrice < 0 || vipPrice > 99999999.99)) {
      return NextResponse.json({ error: "VIP price must be a non-negative amount" }, { status: 400 });
    }
    if (vipAvailable && vipPrice === null) {
      return NextResponse.json({ error: "Enter a VIP price before marking VIP as available" }, { status: 400 });
    }

    patch.vip_available = vipAvailable;
    patch.vip_price = vipPrice;
  }
  const { error } = await supabase.from("clubs").update(patch).eq("id", club.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
