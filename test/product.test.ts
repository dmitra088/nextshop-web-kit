import { describe, expect, it } from "vitest";
import * as catalog from "../src/commerce/catalog.js";
import {
  discountPercent,
  isProductId,
  productTaxonomy,
  shortName,
  type Product,
} from "../src/commerce/product.js";

const product = (overrides: Partial<Product> = {}): Product => ({
  id: "1",
  name: "Studio Over-Ear Monitor, matte black",
  brand: "Aurelis Audio",
  price: 248,
  compareAt: 299,
  rating: 4.4,
  reviews: 1284,
  path: ["electronics", "audio", "headphones"],
  status: "active",
  stock: 40,
  ...overrides,
});

describe("shortName", () => {
  it("keeps the text before the first comma, for anything with a name", () => {
    expect(shortName(product())).toBe("Studio Over-Ear Monitor");
    expect(shortName(product({ name: "Oak Side Table" }))).toBe("Oak Side Table");
    // An order item's snapshot works too.
    expect(shortName({ name: "Braided USB-C Cable, 2 m" })).toBe("Braided USB-C Cable");
  });
});

describe("discountPercent", () => {
  it("rounds the saving against the compare-at price, and is 0 when not on sale", () => {
    expect(discountPercent(product())).toBe(17);
    expect(discountPercent(product({ price: 49, compareAt: 69 }))).toBe(29);
    expect(discountPercent(product({ compareAt: undefined }))).toBe(0);
  });
});

describe("productTaxonomy", () => {
  it("builds the breadcrumb trail from the static taxonomy", () => {
    expect(productTaxonomy(product()).trail.map((node) => node.label)).toEqual(["Electronics", "Audio", "Headphones"]);
    const kettle = productTaxonomy(product({ path: ["home", "kitchen"] }));
    expect(kettle.trail.map((node) => node.href)).toEqual(["/category/home", "/category/home/kitchen"]);
  });
});

describe("isProductId", () => {
  it("accepts api.md's ids, 1 to 999999999 as strings", () => {
    for (const id of ["1", "72", "999999999"]) expect(isProductId(id)).toBe(true);
  });

  it("refuses everything else, so it never reaches a service path", () => {
    for (const id of ["", "0", "01", "1000000000", "1.5", "-1", " 1", "1 ", "abc", "1/2", 1, undefined, null]) {
      expect(isProductId(id)).toBe(false);
    }
  });
});

describe("commerce/catalog", () => {
  it("re-exports the same helpers, so mock and live products share one implementation", () => {
    expect(catalog.shortName).toBe(shortName);
    expect(catalog.discountPercent).toBe(discountPercent);
    expect(catalog.productTaxonomy).toBe(productTaxonomy);
    const monitor = catalog.getProduct("1")!;
    expect(catalog.shortName(monitor)).toBe("Studio Over-Ear Monitor");
    expect(catalog.discountPercent(monitor)).toBe(17);
  });
});
