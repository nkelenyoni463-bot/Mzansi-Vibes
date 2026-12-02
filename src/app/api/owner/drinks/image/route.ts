import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isValidDrinkImage } from "@/lib/drinks";

export async function POST(request: Request) {
  const { user, profile, supabase } = await getSessionUser();
  if (!user || profile?.role !== "club_owner" || !supabase) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { data: club } = await supabase.from("clubs").select("id").eq("owner_id", user.id).maybeSingle();
  if (!club) return NextResponse.json({ error: "No club found." }, { status: 404 });

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File) || !isValidDrinkImage(file)) {
    return NextResponse.json({ error: "Choose a JPG, PNG, or WebP image up to 5 MB." }, { status: 400 });
  }
  const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
  const path = `${user.id}/${club.id}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from("drink-images")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const { data } = supabase.storage.from("drink-images").getPublicUrl(path);
  return NextResponse.json({ url: data.publicUrl });
}
