"use client";

import { FormField } from "@/components/auth/form-field";
import { MIN_PASSWORD_LENGTH } from "@/lib/validation";

/** Password plus confirmation, with live feedback on whether they match. */
export function NewPasswordFields({
  password,
  confirmPassword,
  onPasswordChange,
  onConfirmPasswordChange,
  errors,
  label = "Password",
}: {
  password: string;
  confirmPassword: string;
  onPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  errors: Record<string, string>;
  label?: string;
}) {
  const matches = confirmPassword.length > 0 && confirmPassword === password;
  // Only complain once what's typed can no longer become a match
  const mismatch =
    confirmPassword.length > 0 && !password.startsWith(confirmPassword);

  return (
    <>
      <FormField
        id="password"
        label={label}
        type="password"
        autoComplete="new-password"
        required
        value={password}
        onChange={(e) => onPasswordChange(e.target.value)}
        error={errors.password}
        hint={`Use at least ${MIN_PASSWORD_LENGTH} characters`}
      />
      <FormField
        id="confirmPassword"
        label={`Confirm ${label.toLowerCase()}`}
        type="password"
        autoComplete="new-password"
        required
        value={confirmPassword}
        onChange={(e) => onConfirmPasswordChange(e.target.value)}
        error={
          mismatch
            ? "Passwords do not match"
            : matches
              ? undefined
              : errors.confirmPassword
        }
        hint={
          matches ? (
            <span className="text-emerald-700">Passwords match</span>
          ) : undefined
        }
      />
    </>
  );
}
