import { describe, expect, it } from "vitest";
import {
  CHECKOUT_STEPS,
  firstIncompleteStep,
  formatAddress,
  parseAddress,
  parseCheckout,
  paymentSummary,
} from "../src/commerce/checkout.js";
import { DEMO_ADDRESS } from "../src/commerce/orders.js";
import { MAX_WISHLIST, parseWishlist } from "../src/commerce/wishlist.js";

describe("checkout", () => {
  it("parses a complete address and rejects a partial one", () => {
    expect(parseAddress({ ...DEMO_ADDRESS, extra: "x" })).toEqual(DEMO_ADDRESS);
    expect(parseAddress({ ...DEMO_ADDRESS, city: "" })).toBeUndefined();
    expect(parseAddress({ ...DEMO_ADDRESS, phone: 98450 })).toBeUndefined();
    expect(parseAddress("41 Residency Rd")).toBeUndefined();
  });

  it("keeps only the payment method and a card's last four digits", () => {
    expect(parseCheckout({ payment: { method: "card", last4: "4242", number: "4242424242424242" } })).toEqual({
      payment: { method: "card", last4: "4242" },
    });
    expect(parseCheckout({ payment: { method: "card", last4: "42a2" } })).toEqual({ payment: { method: "card" } });
    expect(parseCheckout({ payment: { method: "cash" } })).toEqual({});
    expect(parseCheckout({ payment: { method: "toString" } })).toEqual({});
    expect(parseCheckout(null)).toEqual({});
  });

  it("resumes at the first incomplete step", () => {
    expect(CHECKOUT_STEPS).toEqual(["/checkout/shipping", "/checkout/payment", "/checkout/review"]);
    expect(firstIncompleteStep({})).toBe("/checkout/shipping");
    expect(firstIncompleteStep({ payment: { method: "upi" } })).toBe("/checkout/shipping");
    expect(firstIncompleteStep({ address: DEMO_ADDRESS })).toBe("/checkout/payment");
    expect(firstIncompleteStep({ address: DEMO_ADDRESS, payment: { method: "upi" } })).toBe("/checkout/review");
  });

  it("formats an address and a payment for display", () => {
    expect(formatAddress(DEMO_ADDRESS)).toBe("41 Residency Rd, Bengaluru 560025");
    expect(paymentSummary({ method: "card", last4: "4242" })).toBe("Card ending 4242");
    expect(paymentSummary({ method: "card" })).toBe("Card");
    expect(paymentSummary({ method: "netbanking" })).toBe("Net banking");
  });
});

describe("parseWishlist", () => {
  it("keeps known product ids once, in order", () => {
    expect(parseWishlist(["3", "999", 4, "1", "3", null])).toEqual(["3", "1"]);
    expect(parseWishlist("1")).toEqual([]);
  });

  it("dedupes a long list (the 72-product catalog can't reach MAX_WISHLIST on its own)", () => {
    const ids = Array.from({ length: 150 }, (_, i) => String((i % 72) + 1));
    expect(parseWishlist(ids)).toHaveLength(72);
    expect(MAX_WISHLIST).toBe(100);
  });
});
