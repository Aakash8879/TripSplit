import { z } from "zod";

/**
 * Validates optional receipt URLs, allowing only http:// and https:// schemes.
 */
export const safeReceiptUrlSchema = z
  .string()
  .trim()
  .max(2000)
  .refine(
    (val) => {
      if (!val) return true;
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
