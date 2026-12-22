"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { authHref } from "@/components/auth/auth-href";
import { AuthDownloadAppLink } from "@/components/download/get-app-banner";
import { AuthLayout } from "@/components/auth/auth-layout";
import { FormError, FormField } from "@/components/auth/form-field";
import { AuthSkeleton } from "@/components/layout/page-skeletons";
import { Button } from "@/components/ui/button";
import { loadPage } from "@/lib/load-page";
import { sanitizeRedirectPath } from "@/lib/validation";

function LoginForm() {
  const searchParams = useSearchParams();
  const redirectTo = sanitizeRedirectPath(searchParams.get("redirect"));

  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    let signedIn = false;
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to sign in");
        return;
      }
      // Stay in the loading state until the next page takes over
      signedIn = true;
      loadPage(redirectTo);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      if (!signedIn) setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Sign in"
      description={
        <>
          New here?{" "}
          <Link
            href={authHref("/register", redirectTo)}
            className="font-bold text-sign underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <FormError>{error}</FormError>
        <FormField
          id="username"
          label="Username"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          hint="Joined with an email? You can use that too."
        />
        <FormField
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          labelAction={
            <Link
              href={authHref("/forgot-password", redirectTo)}
              className="text-sm font-bold text-sign underline-offset-4 hover:underline"
            >
              Forgot password?
            </Link>
          }
        />
        <Button type="submit" className="w-full" size="lg" loading={loading}>
          {loading ? "Signing in..." : "Sign in"}
        </Button>
      </form>
      <AuthDownloadAppLink />
    </AuthLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <LoginForm />
    </Suspense>
  );
}
