"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FormError, FormField } from "@/components/auth/form-field";
import { RecoveryCodePanel } from "@/components/auth/recovery-code-panel";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

/** Lets a signed-in user create or replace their recovery code. */
export function RecoveryCodeDialog({
  open,
  onClose,
  username,
  hasRecoveryCode,
}: {
  open: boolean;
  onClose: () => void;
  username: string;
  hasRecoveryCode: boolean;
}) {
  const router = useRouter();
  const [password, setPassword] = React.useState("");
  const [code, setCode] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  function handleClose() {
    if (code) router.refresh();
    setPassword("");
    setCode(null);
    setError(null);
    onClose();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/recovery-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to create a recovery code");
        return;
      }
      setCode(data.recoveryCode);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title={code ? "Save your recovery code" : "Password recovery code"}
      description={
        code
          ? "This is the only time we'll show it."
          : "Use this code to set a new password if you forget yours."
      }
      className="sm:max-w-md"
    >
      {code ? (
        <RecoveryCodePanel
          code={code}
          username={username}
          continueLabel="Done"
          onContinue={handleClose}
        />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {hasRecoveryCode && (
            <p className="text-sm text-muted-foreground">
              You already have a code. Creating a new one stops the old one from
              working.
            </p>
          )}
          <FormError>{error}</FormError>
          <FormField
            id="current-password"
            label="Your password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" size="lg" className="w-full" loading={loading}>
            {loading ? "Creating code..." : "Create recovery code"}
          </Button>
        </form>
      )}
    </Dialog>
  );
}
