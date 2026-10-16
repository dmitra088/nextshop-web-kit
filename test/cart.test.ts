import { describe, expect, it } from "vitest";
import {
  buildCart,
  clampQty,
  MAX_CART_LINES,
  MAX_QTY,
  parseCartLines,
  sameLine,
  totalsFor,
} from "../src/commerce/cart.js";
import { products } from "../src/commerce/catalog.js";

describe("parseCartLines", () => {
  it("returns an empty cart for anything that isn't an array", () => {
    expect(parseCartLines(undefined)).toEqual([]);
    expect(parseCartLines(null)).toEqual([]);
    expect(parseCartLines("[]")).toEqual([]);
    expect(parseCartLines({ productId: "1", qty: 1 })).toEqual([]);
  });

  it("keeps valid lines and drops malformed ones and unknown products", () => {
    const lines = parseCartLines([
      { productId: "1", qty: 2, colour: "Sand" },
      { productId: "999", qty: 1 },
      { productId: 3, qty: 1 },
      "1",
      null,
      [],
      { qty: 1 },
      { productId: "3", qty: 1 },
    ]);
    expect(lines).toEqual([
      { productId: "1", qty: 2, colour: "Sand" },
      { productId: "3", qty: 1 },
    ]);
  });

  it("clamps quantities to 1–MAX_QTY", () => {
    const qtys = [0, -4, 2.7, "3", 25, "abc", null, Infinity].map((qty) => parseCartLines([{ productId: "1", qty }]));
    expect(qtys.map((lines) => lines[0].qty)).toEqual([1, 1, 2, 3, MAX_QTY, 1, 1, MAX_QTY]);
  });

  it("clears a colour the product doesn't come in", () => {
    expect(parseCartLines([{ productId: "1", qty: 1, colour: "Neon" }])).toEqual([{ productId: "1", qty: 1 }]);
    // Product 3 has no colourways at all.
    expect(parseCartLines([{ productId: "3", qty: 1, colour: "Sand" }])).toEqual([{ productId: "3", qty: 1 }]);
  });

  it("merges repeated product + colour lines, capping the merged quantity", () => {
    const lines = parseCartLines([
      { productId: "1", qty: 6, colour: "Sand" },
      { productId: "1", qty: 7, colour: "Sand" },
      { productId: "1", qty: 1, colour: "Slate" },
    ]);
    expect(lines).toEqual([
      { productId: "1", qty: MAX_QTY, colour: "Sand" },
      { productId: "1", qty: 1, colour: "Slate" },
    ]);
  });

  it(`keeps at most ${MAX_CART_LINES} lines`, () => {
    const many = products.map((product) => ({ productId: product.id, qty: 1 }));
    expect(many.length).toBeGreaterThan(MAX_CART_LINES);
    const lines = parseCartLines(many);
    expect(lines).toHaveLength(MAX_CART_LINES);
    expect(lines[0].productId).toBe("1");
    expect(lines.at(-1)?.productId).toBe(String(MAX_CART_LINES));
  });

  it("still merges into a line it kept once the cap is reached", () => {
    const many = products.slice(0, MAX_CART_LINES).map((product) => ({ productId: product.id, qty: 1 }));
    const lines = parseCartLines([...many, { productId: "2", qty: 2 }, { productId: "60", qty: 1 }]);
    expect(lines).toHaveLength(MAX_CART_LINES);
    expect(lines[1]).toEqual({ productId: "2", qty: 3 });
    expect(lines.some((line) => line.productId === "60")).toBe(false);
  });
});

describe("cart helpers", () => {
  it("clampQty", () => {
    expect(clampQty("7")).toBe(7);
    expect(clampQty(11)).toBe(MAX_QTY);
    expect(clampQty(undefined)).toBe(1);
  });

  it("sameLine compares product and colour", () => {
    expect(sameLine({ productId: "1", colour: "Sand" }, { productId: "1", colour: "Sand" })).toBe(true);
    expect(sameLine({ productId: "1", colour: "Sand" }, { productId: "1" })).toBe(false);
    expect(sameLine({ productId: "1" }, { productId: "2" })).toBe(false);
  });

  it("totalsFor adds 8% tax and rounds to cents", () => {
    expect(totalsFor(100)).toEqual({ subtotal: 100, tax: 8, total: 108 });
    expect(totalsFor(266)).toEqual({ subtotal: 266, tax: 21.28, total: 287.28 });
    expect(totalsFor(0.1 + 0.2)).toEqual({ subtotal: 0.3, tax: 0.02, total: 0.32 });
  });

  it("buildCart prices lines against the catalog", () => {
    const cart = buildCart([
      { productId: "1", qty: 1, colour: "Matte black" },
      { productId: "15", qty: 2 },
    ]);
    expect(cart.count).toBe(3);
    expect(cart.lines.map((line) => line.lineTotal)).toEqual([248, 36]);
    expect(cart.lines[0].product.name).toBe("Studio Over-Ear Monitor, matte black");
    expect(cart).toMatchObject({ subtotal: 284, tax: 22.72, total: 306.72 });
    expect(buildCart([])).toEqual({ lines: [], count: 0, subtotal: 0, tax: 0, total: 0 });
  });
});
