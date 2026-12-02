import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await requireRole(["admin"]);
  if (!session.allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const admin = createServiceClient();
  const { data } = await admin.from("profiles").select("*").order("created_at", { ascending: false });
  return NextResponse.json({ users: data ?? [] });
}

export async function DELETE(request: Request) {
  const session = await requireRole(["admin"]);
  if (!session.allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await request.json();
  const admin = createServiceClient();
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
