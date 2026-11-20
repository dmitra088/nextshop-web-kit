import { describe, expect, it } from "vitest";
import { formatPrice, fromCents, toCents } from "../src/commerce/format.js";

describe("fromCents and toCents", () => {
  it("turn a service's integer cents into the dollars formatPrice shows", () => {
    expect(fromCents(24800)).toBe(248);
    expect(fromCents(1999)).toBe(19.99);
    expect(fromCents(0)).toBe(0);
    expect(formatPrice(fromCents(4900))).toBe("$49.00");
  });

  it("turn a dollar input into whole cents, rounding to the nearest cent", () => {
    expect(toCents(248)).toBe(24800);
    expect(toCents(19.99)).toBe(1999);
    expect(toCents(49.999)).toBe(5000);
    expect(toCents(0.004)).toBe(0);
    expect(toCents(0.005)).toBe(1);
  });
});
