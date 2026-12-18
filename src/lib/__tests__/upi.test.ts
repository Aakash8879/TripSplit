import { describe, expect, it } from "vitest";
import { buildUpiPayUrl, isValidUpiId, normalizeUpiId } from "@/lib/upi";
import { guestNameSchema, optionalUpiIdSchema } from "@/lib/validation";

describe("UPI helpers", () => {
  it("validates and normalizes UPI IDs", () => {
    expect(isValidUpiId("rahul.verma@okicici")).toBe(true);
    expect(isValidUpiId("9876543210@ybl")).toBe(true);
    expect(isValidUpiId("invalid-upi")).toBe(false);
    expect(isValidUpiId("a@b")).toBe(false);

    expect(normalizeUpiId("  Rahul@OKAxis ")).toBe("rahul@okaxis");
    expect(normalizeUpiId("   ")).toBeNull();
    expect(normalizeUpiId(null)).toBeNull();
  });

  it("builds NPCI-compliant upi://pay links for INR", () => {
    const url = buildUpiPayUrl({
      upiId: "Rahul@OKICICI",
      payeeName: "Rahul Verma",
      amountMinor: 145050,
      currency: "INR",
      note: "Goa Trip",
    });

    expect(url).toBe(
      "upi://pay?pa=rahul%40okicici&pn=Rahul%20Verma&am=1450.50&cu=INR&tn=Goa%20Trip"
    );
  });

  it("returns null for non-INR currencies, invalid VPAs, or zero amounts", () => {
    expect(
      buildUpiPayUrl({
        upiId: "rahul@okicici",
        payeeName: "Rahul",
        amountMinor: 5000,
        currency: "USD",
      })
    ).toBeNull();

    expect(
      buildUpiPayUrl({
        upiId: "not-a-vpa",
        payeeName: "Rahul",
        amountMinor: 5000,
        currency: "INR",
      })
    ).toBeNull();

    expect(
      buildUpiPayUrl({
        upiId: "rahul@okicici",
        payeeName: "Rahul",
        amountMinor: 0,
        currency: "INR",
      })
    ).toBeNull();
  });
});

describe("Guest & UPI validation schemas", () => {
  it("accepts blank string to clear UPI ID and rejects malformed VPAs", () => {
    expect(optionalUpiIdSchema.parse("")).toBeNull();
    expect(optionalUpiIdSchema.parse("  Aakash@Paytm  ")).toBe("aakash@paytm");
    expect(optionalUpiIdSchema.safeParse("bad-upi").success).toBe(false);
  });

  it("validates guest names", () => {
    expect(guestNameSchema.parse("  Rohan  ")).toBe("Rohan");
    expect(guestNameSchema.safeParse("A").success).toBe(false);
  });
});
