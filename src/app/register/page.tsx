"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";

function strongPassword(value: string) {
  return value.length >= 8 && /[A-Za-z]/.test(value) && /\d/.test(value);
}

export default function RegisterSeekerPage() {
  const router = useRouter();
  const [form, setForm] = useState({ first_name: "", last_name: "", email: "", password: "", consent: false });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [welcome, setWelcome] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.consent) return setError("POPIA consent is required.");
    if (!strongPassword(form.password)) {
      return setError("Password must be at least 8 characters and include a letter and a number.");
    }
    setLoading(true);
    setError("");
    try {
      const supabase = createClient();
      const { data, error: err } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/`,
          data: {
            first_name: form.first_name,
            last_name: form.last_name,
            role: "vibe_seeker",
            popia_consent: true,
          },
        },
      });
      if (err) {
        setError(err.message);
        return;
      }
      if (!data.session) {
        setError("Check your email to confirm the account, then log in.");
        return;
      }
      setLoading(false);
      setWelcome(true);
      await new Promise<void>((resolve) => window.setTimeout(resolve, 1500));
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create your account. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Make tonight count"
      title="Find your"
      highlight="next favorite."
      description="Discover the spots, sounds and nights out that make South African nightlife one of a kind."
    >
    <Card className="auth-card auth-card--signup mx-auto max-w-md p-6 sm:p-8">
      <div className="auth-card-heading">
        <p className="auth-card-eyebrow">FREE TO JOIN</p>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">Join the vibe</h1>
        <p>Create your account and start exploring.</p>
      </div>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <div>
          <Label className="auth-label" htmlFor="first">Name</Label>
          <Input className="auth-input" id="first" autoComplete="given-name" required value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
        </div>
        <div>
          <Label className="auth-label" htmlFor="last">Surname</Label>
          <Input className="auth-input" id="last" autoComplete="family-name" required value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
        </div>
        <div>
          <Label className="auth-label" htmlFor="email">Email address</Label>
          <Input className="auth-input" id="email" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div>
          <Label className="auth-label" htmlFor="password">Password</Label>
          <Input className="auth-input" id="password" type="password" autoComplete="new-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </div>
        <label className="auth-consent flex items-start gap-2 text-sm">
          <input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
          I consent to ZIYAWA processing my personal information for account and platform purposes.
        </label>
        {error && <p role="alert" className="auth-error">{error}</p>}
        <Button className="auth-submit w-full" disabled={loading}>
          {loading && <span className="auth-spinner auth-spinner--small" aria-hidden="true" />}
          {loading ? "Creating your account…" : "Create account"}
        </Button>
      </form>
      <p className="auth-links mt-5 text-sm">
        Already a member? <Link className="text-[var(--gold)]" href="/login">Log in</Link><br />
        Listing a venue? <Link className="text-[var(--gold)]" href="/register/owner">Register as a club owner</Link>
      </p>
      {(loading || welcome) && (
        <div className="auth-progress" role="status" aria-live="polite">
          <div className={`auth-progress-card${welcome ? " auth-progress-card--welcome" : ""}`}>
            {welcome ? (
              <>
                <span className="auth-welcome-mark" aria-hidden="true">✦</span>
                <strong>WELCOME TO ZIYAWA VIBES</strong>
                <span>Your account is ready. Let&apos;s find your next favorite.</span>
              </>
            ) : (
              <>
                <span className="auth-spinner" aria-hidden="true" />
                <strong>ZIYAWA loading</strong>
                <span>Creating your account securely…</span>
              </>
            )}
          </div>
        </div>
      )}
    </Card>
    </AuthShell>
  );
}
