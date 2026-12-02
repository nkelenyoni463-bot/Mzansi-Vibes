import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";

export async function POST(request: Request) {
  const { user, profile, supabase } = await getSessionUser();
  if (!user || !supabase || profile?.role !== "club_owner") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data: club } = await supabase.from("clubs").select("id").eq("owner_id", user.id).maybeSingle();
  if (!club) return NextResponse.json({ error: "No club" }, { status: 404 });

  const form = await request.formData();
  const file = form.get("file");
  const caption = String(form.get("caption") || "");
  const kind = String(form.get("kind") || "gallery");
  if (!(file instanceof File)) return NextResponse.json({ error: "file required" }, { status: 400 });
  if (!["cover", "food-cover", "gallery"].includes(kind)) {
    return NextResponse.json({ error: "Unsupported image type." }, { status: 400 });
  }

  const ext = file.name.split(".").pop() || "jpg";
  const path = `${club.id}/${crypto.randomUUID()}.${ext}`;
  const { error: upErr } = await supabase.storage.from("club-media").upload(path, file, { upsert: false });
  if (upErr) return NextResponse.json({ error: upErr.message }, { status: 400 });
  const { data: pub } = supabase.storage.from("club-media").getPublicUrl(path);

  let updateError: { message: string } | null = null;
  let savedUrl: string | null = null;

  if (kind === "cover") {
    const { data, error } = await supabase
      .from("clubs")
      .update({ cover_image_url: pub.publicUrl })
      .eq("id", club.id)
      .select("cover_image_url")
      .maybeSingle();
    updateError = error;
    savedUrl = data?.cover_image_url ?? null;
  } else if (kind === "food-cover") {
    const { data, error } = await supabase
      .from("clubs")
      .update({ food_cover_image_url: pub.publicUrl })
      .eq("id", club.id)
      .select("food_cover_image_url")
      .maybeSingle();
    updateError = error;
    savedUrl = data?.food_cover_image_url ?? null;
  } else {
    const { error } = await supabase.from("club_gallery").insert({ club_id: club.id, image_url: pub.publicUrl, caption });
    updateError = error;
  }

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 400 });
  }
  if (savedUrl && kind !== "gallery" && savedUrl !== pub.publicUrl) {
    return NextResponse.json({ error: "The cover image could not be saved. Please apply the latest database migration and try again." }, { status: 400 });
  }

  revalidatePath(`/clubs/${club.id}`);
  if (kind === "food-cover") revalidatePath(`/clubs/${club.id}/food`);

  return NextResponse.json({ url: pub.publicUrl });
}

export async function DELETE(request: Request) {
  const { user, profile, supabase } = await getSessionUser();
  if (!user || !supabase || profile?.role !== "club_owner") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await request.json();
  const { data: club } = await supabase.from("clubs").select("id").eq("owner_id", user.id).maybeSingle();
  if (!club) return NextResponse.json({ error: "No club" }, { status: 404 });
  await supabase.from("club_gallery").delete().eq("id", id).eq("club_id", club.id);
  return NextResponse.json({ ok: true });
}
