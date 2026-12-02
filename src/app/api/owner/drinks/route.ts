import { NextResponse } from "next/server";
import { requireOwnerClub } from "@/lib/owner";
import { DRINK_CATEGORIES, isValidDrinkPrice } from "@/lib/drinks";

function validDrink(body: Record<string, unknown>, userId: string, clubId: string) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const brand = typeof body.brand === "string" ? body.brand.trim() : "";
  const packageSize = typeof body.package_size === "string" ? body.package_size.trim() : "";
  const category = body.category;
  const volume = body.volume_ml;
  const imageUrl = body.image_url;
  const imagePrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/drink-images/${userId}/${clubId}/`;

  if (
    !name || name.length > 120 ||
    brand.length > 100 ||
    !packageSize || packageSize.length > 80 ||
    typeof category !== "string" || !DRINK_CATEGORIES.includes(category as (typeof DRINK_CATEGORIES)[number]) ||
    !isValidDrinkPrice(body.price) ||
    (volume !== null && volume !== undefined && (!Number.isInteger(volume) || Number(volume) < 1 || Number(volume) > 20000)) ||
    (imageUrl !== null && imageUrl !== undefined &&
      (typeof imageUrl !== "string" || !imageUrl.startsWith(imagePrefix)))
  ) return null;

  return {
    name,
    brand,
    package_size: packageSize,
    category,
    volume_ml: volume ?? null,
    description: typeof body.description === "string" ? body.description.trim().slice(0, 500) || null : null,
    image_url: imageUrl ?? null,
    price: body.price,
    availability: typeof body.availability === "boolean" ? body.availability : true,
  };
}

export async function POST(request: Request) {
  const ctx = await requireOwnerClub();
  if (!ctx.ok) return ctx.response;
  const body: unknown = await request.json();
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid drink details." }, { status: 400 });
  }
  const values = validDrink(body as Record<string, unknown>, ctx.userId, ctx.clubId);
  if (!values) return NextResponse.json({ error: "Check the drink name, category, package, price, volume and image." }, { status: 400 });

  const { data, error } = await ctx.supabase
    .from("venue_drinks")
    .insert({ ...values, club_id: ctx.clubId })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, id: data.id });
}

export async function PUT(request: Request) {
  const ctx = await requireOwnerClub();
  if (!ctx.ok) return ctx.response;
  const body: unknown = await request.json();
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid drink details." }, { status: 400 });
  }
  const record = body as Record<string, unknown>;
  if (typeof record.id !== "string" || !record.id) {
    return NextResponse.json({ error: "Drink id is required." }, { status: 400 });
  }
  const values = validDrink(record, ctx.userId, ctx.clubId);
  if (!values) return NextResponse.json({ error: "Check the drink name, category, package, price, volume and image." }, { status: 400 });

  const { data, error } = await ctx.supabase
    .from("venue_drinks")
    .update(values)
    .eq("id", record.id)
    .eq("club_id", ctx.clubId)
    .select("id")
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  if (!data) return NextResponse.json({ error: "Drink not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const ctx = await requireOwnerClub();
  if (!ctx.ok) return ctx.response;
  const body: unknown = await request.json();
  if (!body || typeof body !== "object" || Array.isArray(body) || typeof (body as Record<string, unknown>).id !== "string") {
    return NextResponse.json({ error: "Drink id is required." }, { status: 400 });
  }
  const { data, error } = await ctx.supabase
    .from("venue_drinks")
    .delete()
    .eq("id", (body as Record<string, string>).id)
    .eq("club_id", ctx.clubId)
    .select("id")
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  if (!data) return NextResponse.json({ error: "Drink not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
