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
  registerSchema,
  sanitizeRedirectPath,
} from "@/lib/validation";

function RegisterForm() {
  const searchParams = useSearchParams();
  const redirectTo = sanitizeRedirectPath(searchParams.get("redirect"));

  const [name, setName] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {},
  );
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [created, setCreated] = React.useState<{
    username: string;
    recoveryCode: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setError(null);
    setFieldErrors({});

    const values = { name, username, password, confirmPassword };
    const parsed = registerSchema.safeParse(values);
    if (!parsed.success) {
      const errors = firstFieldErrors(parsed.error);
      setFieldErrors(errors);
      focusFirstError(form, errors);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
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
          setError(data.error || "Unable to create account");
        }
        return;
      }
      setCreated({
        username: data.user.username,
        recoveryCode: data.recoveryCode,
      });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (created) {
    return (
      <AuthLayout
        title="Save your recovery code"
        description="If you forget your password, you'll need this code to reset it. We won't show it again."
      >
        <RecoveryCodePanel
          code={created.recoveryCode}
          username={created.username}
          continueLabel="Continue to Put Hisab"
          onContinue={() => loadPage(redirectTo)}
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      description={
        <>
          Already have one?{" "}
          <Link
            href={authHref("/login", redirectTo)}
            className="font-bold text-sign underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormError>{error}</FormError>
        <FormField
          id="name"
          label="Full name"
          autoComplete="name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={fieldErrors.name}
        />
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
          hint="Friends use this to add you to trips. Letters, numbers and underscores."
        />
        <NewPasswordFields
          password={password}
          confirmPassword={confirmPassword}
          onPasswordChange={setPassword}
          onConfirmPasswordChange={setConfirmPassword}
          errors={fieldErrors}
        />
        <Button type="submit" className="w-full" size="lg" loading={loading}>
          {loading ? "Creating account..." : "Create account"}
        </Button>
      </form>
      <AuthDownloadAppLink />
    </AuthLayout>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <RegisterForm />
    </Suspense>
  );
}
