import { describe, expect, it } from "vitest";
import { safeReceiptUrlSchema, sanitizeRedirectPath } from "../validation";

describe("sanitizeRedirectPath", () => {
  it("falls back when empty", () => {
    expect(sanitizeRedirectPath(null)).toBe("/dashboard");
    expect(sanitizeRedirectPath("")).toBe("/dashboard");
  });
  it("allows relative app paths", () => {
    expect(sanitizeRedirectPath("/invite/abc")).toBe("/invite/abc");
  });
  it("rejects absolute and protocol-relative URLs", () => {
    expect(sanitizeRedirectPath("https://evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("//evil.com")).toBe("/dashboard");
  });
});

describe("safeReceiptUrlSchema", () => {
  it("accepts http(s) and empty values", () => {
    expect(safeReceiptUrlSchema.safeParse("https://a.com/r.png").success).toBe(true);
    expect(safeReceiptUrlSchema.safeParse("").success).toBe(true);
    expect(safeReceiptUrlSchema.safeParse(null).success).toBe(true);
  });
  it("rejects javascript: and malformed URLs", () => {
    expect(safeReceiptUrlSchema.safeParse("javascript:alert(1)").success).toBe(false);
    expect(safeReceiptUrlSchema.safeParse("not a url").success).toBe(false);
  });
});
