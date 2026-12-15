import { describe, expect, it } from "vitest";
import { generateRecoveryCode, hashRecoveryCode } from "../recovery-code";
import {
  firstFieldErrors,
  loginSchema,
  registerSchema,
  usernameSchema,
} from "../validation";

const valid = {
  name: "Aakash",
  username: "aakash_1",
  password: "long-enough",
  confirmPassword: "long-enough",
};

describe("usernameSchema", () => {
  it("normalises case, spaces and a leading @", () => {
    expect(usernameSchema.parse("  @Aakash_1 ")).toBe("aakash_1");
  });
  it.each(["ab", "a".repeat(21), "has space", "a@b.com", "naïve"])(
    "rejects %s",
    (value) => expect(usernameSchema.safeParse(value).success).toBe(false)
  );
});

describe("registerSchema", () => {
  it("accepts matching passwords", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });
  it("reports a mismatch together with other field errors", () => {
    const result = registerSchema.safeParse({
      ...valid,
      username: "x",
      confirmPassword: "different",
    });
    expect(Object.keys(firstFieldErrors(result.error!)).sort()).toEqual([
      "confirmPassword",
      "username",
    ]);
  });
  it("rejects passwords bcrypt would silently cut off", () => {
    const password = "é".repeat(40);
    expect(
      registerSchema.safeParse({ ...valid, password, confirmPassword: password })
        .success
    ).toBe(false);
  });
  it("rejects a missing body without throwing", () => {
    expect(registerSchema.safeParse(null).success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("still accepts an email for older accounts", () => {
    expect(
      loginSchema.parse({ username: "Old@Example.com", password: "x" }).username
    ).toBe("old@example.com");
  });
});

describe("recovery codes", () => {
  it("are formatted in groups and differ each time", () => {
    const code = generateRecoveryCode();
    expect(code).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){3}[0-9A-HJKMNP-TV-Z]{4}$/);
    expect(generateRecoveryCode()).not.toBe(code);
  });
  it("match regardless of case, spacing and look-alike letters", () => {
    expect(hashRecoveryCode("ol1i 2345-6789-abcd")).toBe(
      hashRecoveryCode("0111-2345-6789-ABCD")
    );
  });
});
