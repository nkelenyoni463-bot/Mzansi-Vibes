import { NextResponse } from "next/server";
import { requireOwnerClub } from "@/lib/owner";
import { validateVenueDrink } from "@/lib/venue-drink-validation";

export async function POST(request: Request) {
  const ctx = await requireOwnerClub();
  if (!ctx.ok) return ctx.response;
  const body: unknown = await request.json();
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid drink details." }, { status: 400 });
  }
  const values = validateVenueDrink(body as Record<string, unknown>, ctx.userId, ctx.clubId);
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
  const values = validateVenueDrink(record, ctx.userId, ctx.clubId);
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
