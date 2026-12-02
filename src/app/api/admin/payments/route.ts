import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const session = await requireRole(["admin"]);
  if (!session.allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const clubId = searchParams.get("club");
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const admin = createServiceClient();
  let q = admin.from("payments").select("*, clubs(company_name)").order("payment_date", { ascending: false });
  if (status) q = q.eq("status", status);
  if (clubId) q = q.eq("club_id", clubId);
  if (from) q = q.gte("payment_date", from);
  if (to) q = q.lte("payment_date", to);
  const { data } = await q;
  return NextResponse.json({ payments: data ?? [] });
}
