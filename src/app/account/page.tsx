"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";

const avatarTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxAvatarSize = 5 * 1024 * 1024;

export default function AccountPage() {
  const router = useRouter();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const supabase = createClient();
        const { data, error } = await supabase.auth.getUser();
        if (error) throw error;
        if (!data.user) {
          router.replace("/login?next=/account");
          return;
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("first_name, last_name, email, profile_image_url")
          .eq("id", data.user.id)
          .maybeSingle();
        if (profileError) throw profileError;

        if (active) {
          setFirstName(profile?.first_name ?? "");
          setLastName(profile?.last_name ?? "");
          setEmail(profile?.email ?? data.user.email ?? "");
          setProfileImageUrl(profile?.profile_image_url ?? null);
        }
      } catch (error) {
        if (active) {
          setMessage(error instanceof Error ? error.message : "Could not load your account.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadProfile();
    return () => {
      active = false;
    };
  }, [router]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) {
        router.replace("/login?next=/account");
        return;
      }

      const { error } = await supabase
        .from("profiles")
        .update({ first_name: firstName, last_name: lastName })
        .eq("id", user.id);
      if (error) throw error;
      setMessage("Account details saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save your account.");
    }
  }

  async function uploadProfileImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!avatarTypes.has(file.type)) {
      setMessage("Choose a JPEG, PNG or WebP image.");
      return;
    }
    if (file.size > maxAvatarSize) {
      setMessage("Choose an image smaller than 5 MB.");
      return;
    }

    setUploading(true);
    setMessage("");
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) {
        router.replace("/login?next=/account");
        return;
      }

      const imagePath = `${user.id}/avatar`;
      const { error: uploadError } = await supabase.storage
        .from("profile-images")
        .upload(imagePath, file, {
          cacheControl: "0",
          contentType: file.type,
          upsert: true,
        });
      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from("profile-images").getPublicUrl(imagePath);
      const imageUrl = `${data.publicUrl}?v=${Date.now()}`;
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ profile_image_url: imageUrl })
        .eq("id", user.id);
      if (updateError) throw updateError;

      setProfileImageUrl(imageUrl);
      setMessage("Profile photo updated.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not upload your profile photo.");
    } finally {
      setUploading(false);
    }
  }

  if (loading) return <p className="text-zinc-400">Loading account…</p>;

  return (
    <Card className="account-card mx-auto max-w-xl p-6 sm:p-8">
      <div className="account-heading">
        <div>
          <p className="account-eyebrow">YOUR SPACE</p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl">Account</h1>
          <p>Keep your profile up to date.</p>
        </div>
      </div>

      <section className="account-photo">
        <div className="account-photo-preview">
          {profileImageUrl ? (
            <Image src={profileImageUrl} alt="Your profile photo" width={104} height={104} unoptimized />
          ) : (
            <UserRound aria-hidden />
          )}
        </div>
        <div className="account-photo-details">
          <h2>Profile photo</h2>
          <p>Choose an image so people can recognize your account. JPEG, PNG or WebP, up to 5 MB.</p>
          <Label className="account-photo-upload">
            {uploading ? "Uploading…" : "Choose photo"}
            <Input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploading}
              onChange={uploadProfileImage}
              className="sr-only"
            />
          </Label>
        </div>
      </section>

      <form onSubmit={save} className="mt-7 space-y-4">
        <div>
          <Label>Name</Label>
          <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
        </div>
        <div>
          <Label>Surname</Label>
          <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
        </div>
        <div>
          <Label>Email</Label>
          <Input value={email} disabled />
        </div>
        {message && <p role="status" className="text-sm text-[var(--gold)]">{message}</p>}
        <Button className="w-full">Save account</Button>
      </form>
    </Card>
  );
}
