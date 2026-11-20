import { describe, expect, it } from "vitest";
import { getProduct, products, productsUnder } from "../src/commerce/catalog.js";
import {
  hrefWith,
  matchesQuery,
  PAGE_SIZE,
  parseCatalogQuery,
  runCatalogQuery,
  searchCatalog,
  toSearchParams,
} from "../src/commerce/catalog-query.js";

describe("catalog", () => {
  it("has the prototype's 72 products, with /products/1 as the Studio Over-Ear Monitor", () => {
    expect(products).toHaveLength(72);
    expect(getProduct("1")?.name).toBe("Studio Over-Ear Monitor, matte black");
    expect(getProduct("73")).toBeUndefined();
  });
});

describe("parseCatalogQuery", () => {
  it("defaults to relevance, page 1 and no facets", () => {
    expect(parseCatalogQuery({})).toEqual({
      q: "",
      types: [],
      min: undefined,
      max: undefined,
      rating: undefined,
      deals: false,
      sort: "relevance",
      page: 1,
    });
  });

  it("reads every facet from the URL", () => {
    const query = parseCatalogQuery({
      q: "  wireless  ",
      type: ["headphones", "speakers"],
      min: "50",
      max: "300",
      rating: "4",
      deals: "1",
      sort: "price-asc",
      page: "2",
    });
    expect(query).toEqual({
      q: "wireless",
      types: ["headphones", "speakers"],
      min: 50,
      max: 300,
      rating: 4,
      deals: true,
      sort: "price-asc",
      page: 2,
    });
  });

  it("ignores junk values", () => {
    const query = parseCatalogQuery({ min: "-5", max: "abc", sort: "cheapest", page: "0", deals: "yes" });
    expect(query.min).toBeUndefined();
    expect(query.max).toBeUndefined();
    expect(query.sort).toBe("relevance");
    expect(query.page).toBe(1);
    expect(query.deals).toBe(false);
  });

  it("ignores a sort that SORTS only inherits, such as constructor, and leaves it out of links", () => {
    for (const sort of ["constructor", "__proto__", "toString", "hasOwnProperty", "valueOf"]) {
      expect(parseCatalogQuery({ sort }).sort, sort).toBe("relevance");
    }
    expect(toSearchParams(parseCatalogQuery({ q: "lamp", sort: "constructor" })).toString()).toBe("q=lamp");
  });

  it("ignores sort=reviews, which only the home page asks catalog-service for", () => {
    expect(parseCatalogQuery({ sort: "reviews" }).sort).toBe("relevance");
  });

  it("never yields a page below 1", () => {
    expect(parseCatalogQuery({ page: "0.5" }).page).toBe(1);
    expect(parseCatalogQuery({ page: "2.9" }).page).toBe(2);
  });
});

describe("toSearchParams and hrefWith", () => {
  it("round-trips a query and leaves defaults out of the URL", () => {
    const query = parseCatalogQuery({ q: "lamp", type: "lighting", sort: "rating", page: "3", deals: "1" });
    const params = toSearchParams(query);
    expect(params.toString()).toBe("q=lamp&type=lighting&deals=1&sort=rating&page=3");
    expect(parseCatalogQuery(Object.fromEntries(params))).toEqual(query);
    expect(toSearchParams(parseCatalogQuery({})).toString()).toBe("");
  });

  it("returns to page 1 on any change but paging", () => {
    const query = parseCatalogQuery({ q: "lamp", page: "3" });
    expect(hrefWith("/search", query, { sort: "price-desc" })).toBe("/search?q=lamp&sort=price-desc");
    expect(hrefWith("/search", query, { page: 4 })).toBe("/search?q=lamp&page=4");
    expect(hrefWith("/products", parseCatalogQuery({}), {})).toBe("/products");
  });
});

describe("matchesQuery and searchCatalog", () => {
  it("matches every term against name, brand and taxonomy labels", () => {
    const monitor = getProduct("1")!;
    expect(matchesQuery(monitor, "aurelis")).toBe(true);
    expect(matchesQuery(monitor, "audio headphones")).toBe(true);
    expect(matchesQuery(monitor, "monitors")).toBe(true);
    expect(matchesQuery(monitor, "kitchen")).toBe(false);
  });

  it("finds products across the catalog", () => {
    const results = searchCatalog("headphones");
    expect(results.length).toBeGreaterThanOrEqual(8);
    expect(results.every((product) => product.path[2] === "headphones" || /headphone/i.test(product.name))).toBe(true);
    expect(searchCatalog("zzzz")).toEqual([]);
  });
});

describe("runCatalogQuery", () => {
  const audio = productsUnder(["electronics", "audio"]);

  it("filters by type and counts types from the other facets only", () => {
    const result = runCatalogQuery(audio, parseCatalogQuery({ type: "speakers" }));
    expect(result.total).toBe(3);
    expect(result.items.every((product) => product.path[2] === "speakers")).toBe(true);
    expect(result.base).toHaveLength(audio.length);
  });

  it("applies price, rating and deal facets", () => {
    const result = runCatalogQuery(products, parseCatalogQuery({ min: "100", max: "200", rating: "4.5" }));
    expect(result.total).toBeGreaterThan(0);
    for (const product of result.items) {
      expect(product.price).toBeGreaterThanOrEqual(100);
      expect(product.price).toBeLessThanOrEqual(200);
      expect(product.rating).toBeGreaterThanOrEqual(4.5);
    }
    const deals = runCatalogQuery(products, parseCatalogQuery({ deals: "1" }));
    expect(deals.items.every((product) => product.compareAt !== undefined)).toBe(true);
  });

  it("sorts by price and pages by PAGE_SIZE", () => {
    const result = runCatalogQuery(products, parseCatalogQuery({ sort: "price-asc" }));
    const prices = result.items.map((product) => product.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(result.items).toHaveLength(PAGE_SIZE);
    expect(result.pageCount).toBe(Math.ceil(products.length / PAGE_SIZE));
  });

  it("clamps a page past the end to the last page", () => {
    const result = runCatalogQuery(products, parseCatalogQuery({ page: "99" }));
    expect(result.page).toBe(result.pageCount);
    expect(result.items.length).toBeGreaterThan(0);
  });

  it("ranks name matches first for a relevance search", () => {
    const result = runCatalogQuery(products, parseCatalogQuery({ q: "speaker" }));
    expect(result.items[0].name.toLowerCase()).toContain("speaker");
  });
});
