"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

function isStrongPassword(value: string) {
  return value.length >= 8 && /[A-Za-z]/.test(value) && /\d/.test(value);
}

function UpdatePasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const recoveryError = searchParams.get("error") === "link";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [updated, setUpdated] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (recoveryError) {
      setSessionError("This reset link is invalid or has expired. Request a new link to continue.");
      setCheckingSession(false);
      return;
    }

    let active = true;
    async function verifyRecoverySession() {
      try {
        const supabase = createClient();
        const { data, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (active && !data.user) {
          setSessionError("Your reset session is missing or has expired. Request a new link to continue.");
        }
        if (active && data.user) setSessionError("");
      } catch {
        if (active) {
          setSessionError("We couldn’t verify this reset session. Request a new link to continue.");
        }
      } finally {
        if (active) setCheckingSession(false);
      }
    }

    void verifyRecoverySession();
    return () => {
      active = false;
    };
  }, [recoveryError]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!isStrongPassword(password)) {
      setError("Use at least 8 characters, including at least one letter and one number.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The passwords don’t match. Check both fields and try again.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(updateError.message);
        return;
      }

      setUpdated(true);
      try {
        const { error: signOutError } = await supabase.auth.signOut();
        setSuccessMessage(
          signOutError
            ? "Your password was updated. If you’re still signed in, log out before signing in again."
            : "Your password was updated. Sign in with your new password.",
        );
      } catch {
        setSuccessMessage("Your password was updated. Continue to sign in with your new password.");
      }
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not update your password. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Account security"
      title="A fresh start"
      highlight="for your account."
      description="Choose a strong new password and get back to discovering the best nights out in Mzansi."
    >
      <Card className="auth-card mx-auto max-w-md p-6 sm:p-8">
        <div className="auth-card-heading">
          <p className="auth-card-eyebrow">SECURE PASSWORD RESET</p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl">
            {updated ? "Password updated" : "Choose a new password"}
          </h1>
          <p>
            {updated
              ? "Your ZIYAWA account is ready to use again."
              : "Set a new password for your ZIYAWA account."}
          </p>
        </div>

        {checkingSession ? (
          <p role="status" className="mt-6 text-sm text-zinc-600">Verifying your secure reset link…</p>
        ) : sessionError ? (
          <div className="mt-6 space-y-4">
            <p role="alert" className="auth-error">{sessionError}</p>
            <Link href="/forgot-password">
              <Button className="auth-submit w-full">Request a new reset link</Button>
            </Link>
          </div>
        ) : updated ? (
          <div className="mt-6 space-y-4">
            <p role="status" className="auth-success">{successMessage}</p>
            <Link href="/login">
              <Button className="auth-submit w-full">Go to sign in</Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <Label className="auth-label" htmlFor="new-password">New password</Label>
              <div className="password-input-wrap">
                <Input
                  className="auth-input password-input"
                  id="new-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-describedby="password-requirement"
                />
                <button
                  type="button"
                  className="password-visibility-toggle"
                  aria-label={showPassword ? "Hide new password" : "Show new password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                </button>
              </div>
              <p id="password-requirement" className="password-requirement">
                At least 8 characters, including a letter and a number.
              </p>
            </div>
            <div>
              <Label className="auth-label" htmlFor="confirm-password">Confirm new password</Label>
              <div className="password-input-wrap">
                <Input
                  className="auth-input password-input"
                  id="confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="password-visibility-toggle"
                  aria-label={showConfirmPassword ? "Hide password confirmation" : "Show password confirmation"}
                  aria-pressed={showConfirmPassword}
                  onClick={() => setShowConfirmPassword((visible) => !visible)}
                >
                  {showConfirmPassword ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                </button>
              </div>
            </div>
            {error && <p role="alert" className="auth-error">{error}</p>}
            <Button type="submit" className="auth-submit w-full" disabled={loading}>
              {loading ? "Updating password…" : "Update password"}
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

export default function UpdatePasswordPage() {
  return (
    <Suspense fallback={<p className="py-12 text-center text-zinc-500">Loading password reset…</p>}>
      <UpdatePasswordForm />
    </Suspense>
  );
}
