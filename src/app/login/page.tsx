"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { AuthShell } from "@/components/auth/auth-shell";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/";
  const authError = params.get("error");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const startedAt = Date.now();
    setLoading(true);
    setError("");
    const supabase = createClient();
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    if (err) {
      setLoading(false);
      setError(err.message);
      return;
    }
    await fetch("/api/auth/bootstrap", { method: "POST" });
    const pending = sessionStorage.getItem("ziyawa_pending_club");
    if (pending) {
      await fetch("/api/owner/club", { method: "POST", headers: { "Content-Type": "application/json" }, body: pending });
      sessionStorage.removeItem("ziyawa_pending_club");
      await new Promise<void>((resolve) => window.setTimeout(resolve, Math.max(0, 650 - (Date.now() - startedAt))));
      router.push("/subscribe");
      router.refresh();
      return;
    }
    await new Promise<void>((resolve) => window.setTimeout(resolve, Math.max(0, 650 - (Date.now() - startedAt))));
    router.push(next);
    router.refresh();
  }

  return (
    <AuthShell
      eyebrow="Your night starts here"
      title="Welcome back to"
      highlight="your scene."
      description="Your next great night out is just around the corner. Sign in to pick up where you left off."
    >
      <Card className="auth-card mx-auto max-w-md p-6 sm:p-8">
      <div className="auth-card-heading">
        <p className="auth-card-eyebrow">ZIYAWA MEMBERS</p>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">Welcome back</h1>
        <p>Sign in and get back to the good stuff.</p>
      </div>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <div>
          <Label className="auth-label" htmlFor="email">Email address</Label>
          <Input className="auth-input" id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <Label className="auth-label" htmlFor="password">Password</Label>
          <Input className="auth-input" id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p role="alert" className="auth-error">{error}</p>}
        {authError && !error && <p role="alert" className="auth-error">Could not complete sign-in. Try logging in again.</p>}
        <Button type="submit" className="auth-submit w-full" disabled={loading}>
          {loading && <span className="auth-spinner auth-spinner--small" aria-hidden="true" />}
          {loading ? "Getting things ready…" : "Log in"}
        </Button>
      </form>
      <p className="auth-links mt-5 text-sm">
        <Link href="/forgot-password" className="text-[var(--gold)]">
          Forgot password?
        </Link>
      </p>
      <p className="auth-links mt-2 text-sm">
        New here? <Link href="/register" className="text-[var(--gold)]">Vibe seeker</Link> ·{" "}
        <Link href="/register/owner" className="text-[var(--gold)]">Club owner</Link>
      </p>
      </Card>
      {loading && (
        <div className="auth-progress" role="status" aria-live="polite">
          <div className="auth-progress-card">
            <span className="auth-spinner" aria-hidden="true" />
            <strong>Getting your night started</strong>
            <span>Signing you in securely…</span>
          </div>
        </div>
      )}
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
