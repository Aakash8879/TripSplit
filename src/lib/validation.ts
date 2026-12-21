import { z } from "zod";

const INTERNAL_RECEIPT_PATH_REGEX =
  /^\/api\/trips\/[a-zA-Z0-9_-]+\/receipts\/[a-zA-Z0-9_-]+$/;

/**
 * Validates optional receipt URLs, allowing http://, https://, or internal
 * authenticated `/api/trips/:tripId/receipts/:receiptId` upload paths.
 */
export const safeReceiptUrlSchema = z
  .string()
  .trim()
  .max(2000)
  .refine(
    (val) => {
      if (!val) return true;
      if (INTERNAL_RECEIPT_PATH_REGEX.test(val)) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "Receipt URL must be a valid http:// or https:// URL" }
  )
  .nullable()
  .optional();

/**
 * Prevents open redirects by ensuring redirect targets are relative app paths.
 */
export function sanitizeRedirectPath(
  raw: string | null | undefined,
  fallback: string = "/dashboard"
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return fallback;
  }
  return trimmed;
}

/** Usernames are case-insensitive; a leading "@" is accepted and dropped. */
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .transform((value) => value.replace(/^@/, ""))
  .pipe(
    z
      .string()
      .min(3, "Username must be at least 3 characters")
      .max(20, "Username must be 20 characters or fewer")
      .regex(/^[a-z0-9_]+$/, "Use only letters, numbers and underscores")
  );

export const MIN_PASSWORD_LENGTH = 8;

const newPasswordSchema = z
  .string()
  .min(
    MIN_PASSWORD_LENGTH,
    `Password must be at least ${MIN_PASSWORD_LENGTH} characters`
  )
  // bcrypt ignores everything after 72 bytes
  .refine((value) => new TextEncoder().encode(value).length <= 72, {
    message: "Password is too long",
  });

const passwordsMatch = {
  check: (d: { password: string; confirmPassword: string }) =>
    d.password === d.confirmPassword,
  // `when` reports a mismatch even while other fields are still invalid
  params: {
    path: ["confirmPassword"],
    message: "Passwords do not match",
    when: ({ value }: { value: unknown }) =>
      typeof value === "object" && value !== null,
  },
};

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(60, "Name must be 60 characters or fewer");

export const registerSchema = z
  .object({
    name: displayNameSchema,
    username: usernameSchema,
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine(passwordsMatch.check, passwordsMatch.params);

/** Existing users may still sign in with the email they registered with. */
export const loginIdentifierSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Enter your username")
  .max(254)
  .transform((value) => value.replace(/^@/, ""));

export const loginSchema = z.object({
  username: loginIdentifierSchema,
  password: z.string().min(1, "Enter your password"),
});

export const resetPasswordSchema = z
  .object({
    username: loginIdentifierSchema,
    recoveryCode: z.string().trim().min(1, "Enter your recovery code").max(64),
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine(passwordsMatch.check, passwordsMatch.params);

/** First message per field, for showing errors beside form inputs. */
export function firstFieldErrors(
  error: z.ZodError
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    result[field] ??= issue.message;
  }
  return result;
}

export const guestNameSchema = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(60, "Name must be 60 characters or fewer");

/** Optional UPI VPA (e.g. name@okicici). Empty string clears the UPI ID. */
export const optionalUpiIdSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (typeof val !== "string") return null;
    const trimmed = val.trim().toLowerCase();
    return trimmed.length > 0 ? trimmed : null;
  })
  .refine(
    (val) => val === null || /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/.test(val),
    { message: "Enter a valid UPI ID like name@okicici" }
  );
