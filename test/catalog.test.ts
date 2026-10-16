import { describe, expect, it } from "vitest";
import { departmentOfPath, getProduct } from "../src/commerce/catalog.js";

describe("departmentOfPath", () => {
  it("reads the department from category pages", () => {
    expect(departmentOfPath("/category/electronics")).toBe("electronics");
    expect(departmentOfPath("/category/electronics/audio/headphones")).toBe("electronics");
  });

  it("maps a product page to its product's department", () => {
    expect(departmentOfPath("/products/1")).toBe(getProduct("1")?.path[0]);
    expect(departmentOfPath("/products/1")).toBe("electronics");
  });

  it("is undefined elsewhere, for unknown products and for malformed paths", () => {
    for (const path of [
      "/",
      "/products",
      "/products/",
      "/products/99999",
      "/search",
      "/category",
      "/cart",
      "/products/%E0%A4%A",
    ]) {
      expect(departmentOfPath(path)).toBeUndefined();
    }
  });
});
