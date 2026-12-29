"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getSiteUrl } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { AuthShell } from "@/components/auth/auth-shell";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const callbackUrl = new URL("/auth/callback", getSiteUrl());
      callbackUrl.searchParams.set("next", "/auth/update-password");

      const supabase = createClient();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: callbackUrl.toString(),
      });
      if (resetError) {
        setError(resetError.message);
        return;
      }

      setSent(true);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not send the reset email. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Account access"
      title="Get back to"
      highlight="your scene."
      description="We’ll send you a secure link to choose a new password for your ZIYAWA account."
    >
      <Card className="auth-card mx-auto max-w-md p-6 sm:p-8">
        <div className="auth-card-heading">
          <p className="auth-card-eyebrow">PASSWORD RECOVERY</p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl">Reset your password</h1>
          <p>Enter the email address linked to your account.</p>
        </div>
        {sent ? (
          <div className="mt-6 space-y-4">
            <p role="status" className="auth-success">
              If an account exists for that email, a password reset link is on its way. Check your
              inbox and spam folder.
            </p>
            <Button type="button" className="auth-submit w-full" onClick={() => setSent(false)}>
              Send another link
            </Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <Label className="auth-label" htmlFor="email">Account email</Label>
              <Input
                className="auth-input"
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            {error && <p role="alert" className="auth-error">{error}</p>}
            <Button type="submit" className="auth-submit w-full" disabled={loading}>
              {loading ? "Sending reset link…" : "Email me a reset link"}
            </Button>
          </form>
        )}
        <p className="auth-links mt-5">
          <Link href="/login">Back to sign in</Link>
        </p>
      </Card>
    </AuthShell>
  );
}
