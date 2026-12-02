import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await requireRole(["admin"]);
  if (!session.allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const admin = createServiceClient();
  const { data } = await admin
    .from("clubs")
    .select("*, subscriptions(*), payments(*)")
    .order("created_at", { ascending: false });
  return NextResponse.json({ clubs: data ?? [] });
}

export async function PUT(request: Request) {
  const session = await requireRole(["admin"]);
  if (!session.allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await request.json();
  const admin = createServiceClient();
  const patch: Record<string, unknown> = {};
  if (body.status) patch.status = body.status;
  if (typeof body.is_featured === "boolean") patch.is_featured = body.is_featured;
  const { error } = await admin.from("clubs").update(patch).eq("id", body.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await requireRole(["admin"]);
  if (!session.allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await request.json();
  const admin = createServiceClient();
  const { error } = await admin.from("clubs").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
