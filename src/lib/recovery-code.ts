import { createHash, randomBytes } from "node:crypto";

// Crockford base32: no I, L, O or U, so codes are easy to copy by hand.
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const CODE_LENGTH = 16; // 80 bits of entropy

/** Creates a one-time recovery code such as `7K2M-9QWX-04TB-HZ3C`. */
export function generateRecoveryCode(): string {
  const chars = Array.from(
    randomBytes(CODE_LENGTH),
    (byte) => ALPHABET[byte % ALPHABET.length]
  ).join("");
  return chars.match(/.{4}/g)!.join("-");
}

/**
 * Hashes a code for storage, ignoring case, spaces and dashes. A fast hash is
 * safe here because codes are random, unlike passwords.
 */
export function hashRecoveryCode(code: string): string {
  const normalized = code
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  return createHash("sha256").update(normalized).digest("hex");
}
