"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";

export default function AccountPage() {
  const router = useRouter();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) {
        router.replace("/login?next=/account");
        return;
      }
      setEmail(data.user.email ?? "");
      const { data: profile } = await supabase.from("profiles").select("first_name, last_name, email").eq("id", data.user.id).maybeSingle();
      setFirstName(profile?.first_name ?? "");
      setLastName(profile?.last_name ?? "");
      setEmail(profile?.email ?? data.user.email ?? "");
      setLoading(false);
    });
  }, [router]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from("profiles").update({ first_name: firstName, last_name: lastName }).eq("id", user.id);
    setMessage(error ? error.message : "Saved.");
  }

  if (loading) return <p className="text-zinc-400">Loading…</p>;

  return (
    <Card className="mx-auto max-w-md p-8">
      <h1 className="font-[family-name:var(--font-display)] text-3xl">Account</h1>
      <form onSubmit={save} className="mt-6 space-y-4">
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
        {message && <p className="text-sm text-[var(--gold)]">{message}</p>}
        <Button className="w-full">Save</Button>
      </form>
    </Card>
  );
}
