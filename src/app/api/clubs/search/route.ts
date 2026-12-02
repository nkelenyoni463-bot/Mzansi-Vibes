import { NextResponse } from "next/server";
import { searchClubs } from "@/lib/clubs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  try {
    const clubs = await searchClubs({
      q: searchParams.get("q") ?? undefined,
      city: searchParams.get("city") ?? undefined,
      province: searchParams.get("province") ?? undefined,
      open_now: searchParams.get("open_now") ?? undefined,
    });
    return NextResponse.json({ clubs });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
