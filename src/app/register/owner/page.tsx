"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { SA_PROVINCES, DEFAULT_HOURS } from "@/lib/constants";
import { AuthShell } from "@/components/auth/auth-shell";

function strongPassword(value: string) {
  return value.length >= 8 && /[A-Za-z]/.test(value) && /\d/.test(value);
}

export default function RegisterOwnerPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    password: "",
    company_name: "",
    address: "",
    city: "",
    province: "Gauteng",
    phone: "",
    venue_email: "",
    consent: false,
  });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.consent) return setError("POPIA consent is required.");
    if (!strongPassword(form.password)) {
      return setError("Password must be at least 8 characters and include a letter and a number.");
    }
    setLoading(true);
    const supabase = createClient();
    const { data, error: err } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/subscribe`,
        data: {
          first_name: form.first_name,
          last_name: form.last_name,
          role: "club_owner",
          popia_consent: true,
        },
      },
    });
    if (err) {
      setLoading(false);
      return setError(err.message);
    }
    const pendingClub = {
      company_name: form.company_name,
      address: form.address,
      city: form.city,
      province: form.province,
      phone: form.phone,
      email: form.venue_email || form.email,
      working_hours: DEFAULT_HOURS,
    };
    const session = data.session;
    if (session) {
      const res = await fetch("/api/owner/club", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pendingClub),
      });
      const json = await res.json();
      setLoading(false);
      if (!res.ok) return setError(json.error || "Could not create club");
      router.push(`/subscribe?club=${json.clubId}`);
      return;
    }
    sessionStorage.setItem("ziyawa_pending_club", JSON.stringify(pendingClub));
    setLoading(false);
    router.push("/login?next=/subscribe");
  }

  return (
    <AuthShell
      wide
      eyebrow="For venue owners"
      title="Put your venue"
      highlight="on the map."
      description="Meet the people looking for their next night out. Set up your venue profile and start welcoming new guests."
    >
    <Card className="auth-card mx-auto max-w-2xl p-6 sm:p-8">
      <div className="auth-card-heading">
        <p className="auth-card-eyebrow">GROW YOUR CROWD</p>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">List your venue</h1>
        <p>R200/month via PayFast after you create the account.</p>
      </div>
      <form onSubmit={onSubmit} className="mt-6 grid gap-4 md:grid-cols-2">
        <div>
          <Label className="auth-label">Your name</Label>
          <Input className="auth-input" autoComplete="given-name" required value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
        </div>
        <div>
          <Label className="auth-label">Surname</Label>
          <Input className="auth-input" autoComplete="family-name" required value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
        </div>
        <div className="md:col-span-2">
          <Label className="auth-label">Company / venue name</Label>
          <Input className="auth-input" autoComplete="organization" required value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} />
        </div>
        <div className="md:col-span-2">
          <Label className="auth-label">Street address</Label>
          <Input className="auth-input" autoComplete="street-address" required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        </div>
        <div>
          <Label className="auth-label">City</Label>
          <Input className="auth-input" autoComplete="address-level2" required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
        </div>
        <div>
          <Label className="auth-label">Province</Label>
          <select
            className="auth-input h-11 w-full rounded-xl border px-3 text-sm"
            value={form.province}
            onChange={(e) => setForm({ ...form, province: e.target.value })}
          >
            {SA_PROVINCES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </div>
        <div>
          <Label className="auth-label">Contact phone</Label>
          <Input className="auth-input" type="tel" autoComplete="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </div>
        <div>
          <Label className="auth-label">Venue email</Label>
          <Input className="auth-input" type="email" autoComplete="email" value={form.venue_email} onChange={(e) => setForm({ ...form, venue_email: e.target.value })} />
        </div>
        <div>
          <Label className="auth-label">Account email</Label>
          <Input className="auth-input" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div>
          <Label className="auth-label">Password</Label>
          <Input className="auth-input" type="password" autoComplete="new-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </div>
        <label className="auth-consent flex items-start gap-2 text-sm md:col-span-2">
          <input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
          I consent to ZIYAWA processing my personal information for account and platform purposes.
        </label>
        {error && <p role="alert" className="auth-error md:col-span-2">{error}</p>}
        <Button className="auth-submit md:col-span-2" disabled={loading}>
          {loading && <span className="auth-spinner auth-spinner--small" aria-hidden="true" />}
          {loading ? "Preparing your listing…" : "Continue to payment"}
        </Button>
      </form>
    </Card>
    </AuthShell>
  );
}
