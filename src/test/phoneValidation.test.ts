import { describe, it, expect } from "vitest";
import {
  validateIndianMobile,
  normalizeIndianMobile,
  formatDisplayMobile,
} from "@/lib/phoneValidation";

describe("validateIndianMobile", () => {
  it("accepts valid 10-digit Indian numbers starting with 6, 7, 8, or 9", () => {
    expect(validateIndianMobile("9876543210").isValid).toBe(true);
    expect(validateIndianMobile("8123456789").isValid).toBe(true);
    expect(validateIndianMobile("7012345678").isValid).toBe(true);
    expect(validateIndianMobile("6301234567").isValid).toBe(true);
  });

  it("accepts valid numbers with +91 country code and formatting", () => {
    const res1 = validateIndianMobile("+919876543210");
    expect(res1.isValid).toBe(true);
    expect(res1.normalized).toBe("+919876543210");

    const res2 = validateIndianMobile("+91 98765 43210");
    expect(res2.isValid).toBe(true);
    expect(res2.normalized).toBe("+919876543210");

    const res3 = validateIndianMobile("+91-98765-43210");
    expect(res3.isValid).toBe(true);
    expect(res3.normalized).toBe("+919876543210");

    const res4 = validateIndianMobile("+91 (987) 654-3210");
    expect(res4.isValid).toBe(true);
    expect(res4.normalized).toBe("+919876543210");
  });

  it("accepts valid numbers with 91 or leading 0 prefix", () => {
    const res91 = validateIndianMobile("919876543210");
    expect(res91.isValid).toBe(true);
    expect(res91.normalized).toBe("+919876543210");

    const res0 = validateIndianMobile("09876543210");
    expect(res0.isValid).toBe(true);
    expect(res0.normalized).toBe("+919876543210");
  });

  it("rejects empty or whitespace-only inputs", () => {
    expect(validateIndianMobile("").isValid).toBe(false);
    expect(validateIndianMobile("   ").isValid).toBe(false);
    expect(validateIndianMobile(null).isValid).toBe(false);
    expect(validateIndianMobile(undefined).isValid).toBe(false);
  });

  it("rejects inputs with invalid characters", () => {
    expect(validateIndianMobile("98765abcde").isValid).toBe(false);
    expect(validateIndianMobile("9876543210@").isValid).toBe(false);
    expect(validateIndianMobile("call-me-now").isValid).toBe(false);
  });

  it("rejects numbers with invalid lengths", () => {
    expect(validateIndianMobile("987654321").isValid).toBe(false); // 9 digits
    expect(validateIndianMobile("98765432100").isValid).toBe(false); // 11 digits without 0
    expect(validateIndianMobile("+91987654321").isValid).toBe(false); // 9 digits after +91
    expect(validateIndianMobile("+9198765432100").isValid).toBe(false); // 11 digits after +91
  });

  it("rejects 10-digit numbers starting with digits other than 6, 7, 8, 9", () => {
    expect(validateIndianMobile("5876543210").isValid).toBe(false);
    expect(validateIndianMobile("4876543210").isValid).toBe(false);
    expect(validateIndianMobile("3876543210").isValid).toBe(false);
    expect(validateIndianMobile("2876543210").isValid).toBe(false);
    expect(validateIndianMobile("1876543210").isValid).toBe(false);
  });
});

describe("normalizeIndianMobile", () => {
  it("normalizes diverse valid inputs to canonical E.164 (+91XXXXXXXXXX)", () => {
    expect(normalizeIndianMobile("9876543210")).toBe("+919876543210");
    expect(normalizeIndianMobile("+91 98765 43210")).toBe("+919876543210");
    expect(normalizeIndianMobile("09876543210")).toBe("+919876543210");
    expect(normalizeIndianMobile("919876543210")).toBe("+919876543210");
  });

  it("returns null for invalid inputs", () => {
    expect(normalizeIndianMobile("")).toBeNull();
    expect(normalizeIndianMobile("12345")).toBeNull();
    expect(normalizeIndianMobile("invalid")).toBeNull();
  });
});

describe("formatDisplayMobile", () => {
  it("formats normalized mobile number for clean readable display", () => {
    expect(formatDisplayMobile("+919876543210")).toBe("+91 98765 43210");
    expect(formatDisplayMobile("9876543210")).toBe("+91 98765 43210");
  });

  it("returns empty string for empty input", () => {
    expect(formatDisplayMobile("")).toBe("");
    expect(formatDisplayMobile(null)).toBe("");
  });
});
