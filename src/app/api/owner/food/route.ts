import { NextResponse } from "next/server";
import { requireOwnerClub } from "@/lib/owner";

export async function POST(request: Request) {
  const ctx = await requireOwnerClub();
  if (!ctx.ok) return ctx.response;
  const body = await request.json();
  const { error } = await ctx.supabase.from("food_menu_items").insert({
    club_id: ctx.clubId,
    name: body.name,
    description: body.description ?? null,
    price: body.price,
    sort_order: body.sort_order ?? 0,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function PUT(request: Request) {
  const ctx = await requireOwnerClub();
  if (!ctx.ok) return ctx.response;
  const body = await request.json();
  const { error } = await ctx.supabase
    .from("food_menu_items")
    .update({ name: body.name, description: body.description, price: body.price, sort_order: body.sort_order })
    .eq("id", body.id)
    .eq("club_id", ctx.clubId);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const ctx = await requireOwnerClub();
  if (!ctx.ok) return ctx.response;
  const { id } = await request.json();
  await ctx.supabase.from("food_menu_items").delete().eq("id", id).eq("club_id", ctx.clubId);
  return NextResponse.json({ ok: true });
}
