import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await requireRole(["admin"]);
  if (!session.allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const admin = createServiceClient();
  const { data } = await admin.from("breach_notifications").select("*").order("created_at", { ascending: false });
  return NextResponse.json({ items: data ?? [] });
}

export async function POST(request: Request) {
  const session = await requireRole(["admin"]);
  if (!session.allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await request.json();
  const admin = createServiceClient();
  const { error } = await admin.from("breach_notifications").insert({
    title: body.title,
    description: body.description,
    status: body.status || "draft",
    created_by: session.user!.id,
    notified_at: body.status === "notified" ? new Date().toISOString() : null,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  console.info("[POPIA breach]", body.title);
  return NextResponse.json({ ok: true });
}
