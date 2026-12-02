import { NextResponse } from "next/server";
import { getSessionUser, promoteAdminsIfNeeded } from "@/lib/auth";

export async function POST() {
  const { user } = await getSessionUser();
  if (user?.email) await promoteAdminsIfNeeded(user.id, user.email);
  return NextResponse.json({ ok: true });
}
