import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { DRINK_CATEGORIES } from "@/lib/drinks";
import type { DrinkCategory } from "@/lib/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const term = (searchParams.get("q") ?? "").replace(/[^\p{L}\p{N}\s-]/gu, "").trim();
  const category = searchParams.get("category");
  const supabase = await createClient();
  let query = supabase
    .from("venue_drinks")
    .select("*, clubs!inner(id, company_name, city)")
    .order("created_at", { ascending: false })
    .limit(300);

  if (category && DRINK_CATEGORIES.includes(category as DrinkCategory)) {
    query = query.eq("category", category);
  }
  if (term) query = query.or(`name.ilike.%${term}%,brand.ilike.%${term}%`);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ drinks: data ?? [] });
}
