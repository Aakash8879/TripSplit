"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { authHref } from "@/components/auth/auth-href";
import { AuthDownloadAppLink } from "@/components/download/get-app-banner";
import { AuthLayout } from "@/components/auth/auth-layout";
import {
  focusFirstError,
  FormError,
  FormField,
} from "@/components/auth/form-field";
import { NewPasswordFields } from "@/components/auth/new-password-fields";
import { RecoveryCodePanel } from "@/components/auth/recovery-code-panel";
import { AuthSkeleton } from "@/components/layout/page-skeletons";
import { Button } from "@/components/ui/button";
import { loadPage } from "@/lib/load-page";
import {
  firstFieldErrors,
  resetPasswordSchema,
  sanitizeRedirectPath,
} from "@/lib/validation";

function ForgotPasswordForm() {
  const searchParams = useSearchParams();
  const redirectTo = sanitizeRedirectPath(searchParams.get("redirect"));

  const [username, setUsername] = React.useState("");
  const [recoveryCode, setRecoveryCode] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {},
  );
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [newCode, setNewCode] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setError(null);
    setFieldErrors({});

    const values = { username, recoveryCode, password, confirmPassword };
    const parsed = resetPasswordSchema.safeParse(values);
    if (!parsed.success) {
      const errors = firstFieldErrors(parsed.error);
      setFieldErrors(errors);
      focusFirstError(form, errors);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) {
          setFieldErrors(data.fieldErrors);
          focusFirstError(form, data.fieldErrors);
        } else {
          setError(data.error || "Unable to reset password");
        }
        return;
      }
      setNewCode(data.recoveryCode);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (newCode) {
    return (
      <AuthLayout
        title="Password changed"
        description="You're signed in here and signed out everywhere else. Your old code no longer works, so save this new one."
      >
        <RecoveryCodePanel
          code={newCode}
          username={username.trim()}
          continueLabel="Continue to Put Hisab"
          onContinue={() => loadPage(redirectTo)}
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Reset your password"
      description="Enter the recovery code you saved, then choose a new password."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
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
          error={fieldErrors.username}
        />
        <FormField
          id="recoveryCode"
          label="Recovery code"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          required
          placeholder="XXXX-XXXX-XXXX-XXXX"
          className="font-mono"
          value={recoveryCode}
          onChange={(e) => setRecoveryCode(e.target.value)}
          error={fieldErrors.recoveryCode}
          hint="The 16-character code you saved when you created it."
        />
        <NewPasswordFields
          label="New password"
          password={password}
          confirmPassword={confirmPassword}
          onPasswordChange={setPassword}
          onConfirmPasswordChange={setConfirmPassword}
          errors={fieldErrors}
        />
        <Button type="submit" className="w-full" size="lg" loading={loading}>
          {loading ? "Changing password..." : "Change password"}
        </Button>
        <p className="text-center text-sm">
          <Link
            href={authHref("/login", redirectTo)}
            className="font-bold text-sign underline-offset-4 hover:underline"
          >
            Back to sign in
          </Link>
        </p>
      </form>
      <AuthDownloadAppLink />
    </AuthLayout>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
