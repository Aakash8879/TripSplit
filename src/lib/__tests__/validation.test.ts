import { describe, expect, it } from "vitest";
import { detectReceiptMimeType, isInternalReceiptUrl } from "../receipt-image";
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
  it("accepts http(s), internal receipt paths, and empty values", () => {
    expect(safeReceiptUrlSchema.safeParse("https://a.com/r.png").success).toBe(true);
    expect(
      safeReceiptUrlSchema.safeParse("/api/trips/trip_123/receipts/rec_456").success
    ).toBe(true);
    expect(safeReceiptUrlSchema.safeParse("").success).toBe(true);
    expect(safeReceiptUrlSchema.safeParse(null).success).toBe(true);
  });
  it("rejects javascript:, traversal, and malformed URLs", () => {
    expect(safeReceiptUrlSchema.safeParse("javascript:alert(1)").success).toBe(false);
    expect(
      safeReceiptUrlSchema.safeParse("/api/trips/../admin/receipts/1").success
    ).toBe(false);
    expect(safeReceiptUrlSchema.safeParse("not a url").success).toBe(false);
  });
});

describe("detectReceiptMimeType", () => {
  it("detects JPEG, PNG, and WebP magic bytes and rejects unknown bytes", () => {
    expect(
      detectReceiptMimeType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))
    ).toBe("image/jpeg");
    expect(
      detectReceiptMimeType(
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
      )
    ).toBe("image/png");
    expect(
      detectReceiptMimeType(
        new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])
      )
    ).toBe("image/webp");
    expect(
      detectReceiptMimeType(new Uint8Array([0x3c, 0x73, 0x76, 0x67, 0, 0, 0, 0, 0, 0, 0, 0]))
    ).toBeNull();
    expect(isInternalReceiptUrl("/api/trips/t1/receipts/r1")).toBe(true);
    expect(isInternalReceiptUrl("https://example.com/bill.jpg")).toBe(false);
  });
});
