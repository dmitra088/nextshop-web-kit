import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// server-only throws outside React Server Components, so it's stubbed; fetch is stubbed in every test, so nothing here
// reaches catalog-service. The fixtures are api.md's examples.
vi.mock("server-only", () => ({}));

const { catalogQueryParams, countOf, getDepartmentCounts, getProduct, getProductsByIds, listProducts, refineSearch } =
  await import("../src/api/catalog.js");
const { ServiceUnavailableError } = await import("../src/api/client.js");
const { parseCatalogQuery } = await import("../src/commerce/catalog-query.js");

const fetchMock = vi.fn<typeof fetch>();

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** The URL of the nth call to catalog-service. */
const requested = (call = 0) => new URL(String(fetchMock.mock.calls[call][0]));

const speaker = {
  id: "11",
  name: "Smart Speaker Mini",
  brand: "Lumen",
  priceCents: 4900,
  compareAtCents: 6900,
  currency: "USD",
  rating: 4.2,
  reviewCount: 3105,
  path: ["electronics", "audio", "speakers"],
  colours: [
    { name: "Matte black", hex: "#171717" },
    { name: "Sand", hex: "#c9c5bd" },
  ],
  imageUrl: null,
  status: "active",
  stock: 25,
};

const cable = {
  id: "15",
  name: "Braided USB-C Cable, 2 m",
  brand: "Lumen",
  priceCents: 1800,
  compareAtCents: null,
  currency: "USD",
  rating: 4.6,
  reviewCount: 5120,
  path: ["electronics", "computers", "accessories"],
  colours: [],
  imageUrl: null,
  status: "active",
  stock: 120,
};

const page = (items: unknown[]) => ({ items, total: items.length, page: 1, pageCount: 1, facets: { types: {} } });

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => json(page([])));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("CATALOG_INTERNAL_URL", "http://catalog-service:4000");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("catalogQueryParams", () => {
  it("maps a catalog page's URL state, with the category page's path", () => {
    const query = parseCatalogQuery({
      q: "wireless",
      type: ["headphones", "speakers"],
      min: "50",
      max: "300",
      rating: "4",
      deals: "1",
      sort: "price-asc",
      page: "2",
    });
    expect(catalogQueryParams(query, ["electronics", "audio"])).toEqual({
      q: "wireless",
      path: ["electronics", "audio"],
      types: ["headphones", "speakers"],
      min: 50,
      max: 300,
      rating: 4,
      deals: true,
      sort: "price-asc",
      page: 2,
    });
    expect(catalogQueryParams(parseCatalogQuery({}))).toEqual({
      q: "",
      types: [],
      deals: false,
      sort: "relevance",
      page: 1,
    });
  });

  it("cuts q to 100 characters and keeps at most 20 type values, none of them empty, over-long or repeated", () => {
    const types = ["", "x".repeat(51), "headphones", "headphones", ...Array.from({ length: 25 }, (_, i) => `t${i}`)];
    const params = catalogQueryParams(parseCatalogQuery({ q: "a".repeat(150), type: types }));
    expect(params.q).toBe("a".repeat(100));
    expect(params.types).toEqual(["headphones", ...Array.from({ length: 19 }, (_, i) => `t${i}`)]);
  });

  it("leaves out a min or max that doesn't come to a whole number of cents from 1 up", () => {
    expect(catalogQueryParams(parseCatalogQuery({ min: "0.004", max: "1e300" }))).toMatchObject({
      min: undefined,
      max: undefined,
    });
    // Half a cent rounds up to the 1 cent the API accepts.
    expect(catalogQueryParams(parseCatalogQuery({ min: "0.005", max: "0.01" }))).toMatchObject({
      min: 0.005,
      max: 0.01,
    });
  });

  it("keeps page within the integers the API can parse", () => {
    expect(catalogQueryParams(parseCatalogQuery({ page: "1e300" })).page).toBe(Number.MAX_SAFE_INTEGER);
  });
});

describe("listProducts", () => {
  it("sends dollars as cents, the path joined with /, and type repeated", async () => {
    const query = parseCatalogQuery({
      q: "wireless headphones",
      type: ["headphones", "speakers"],
      min: "49.99",
      max: "300",
      rating: "4.5",
      deals: "1",
      sort: "price-asc",
      page: "2",
    });
    await listProducts(catalogQueryParams(query, ["electronics", "audio"]));

    const url = requested();
    expect(url.origin).toBe("http://catalog-service:4000");
    expect(url.pathname).toBe("/api/catalog/products");
    expect(url.searchParams.get("q")).toBe("wireless headphones");
    expect(url.searchParams.get("path")).toBe("electronics/audio");
    expect(url.searchParams.getAll("type")).toEqual(["headphones", "speakers"]);
    expect(url.searchParams.get("min")).toBe("4999");
    expect(url.searchParams.get("max")).toBe("30000");
    expect(url.searchParams.get("rating")).toBe("4.5");
    expect(url.searchParams.get("deals")).toBe("1");
    expect(url.searchParams.get("sort")).toBe("price-asc");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.has("pageSize")).toBe(false);
  });

  it("drops out-of-range values from a hand-edited URL rather than sending them", async () => {
    const query = parseCatalogQuery({
      q: "lamp",
      min: "0.004",
      max: "1e300",
      type: ["", "x".repeat(51)],
      sort: "constructor",
      page: "1e300",
    });
    await listProducts(catalogQueryParams(query));

    const { searchParams } = requested();
    expect([...searchParams.keys()]).toEqual(["q", "page"]);
    expect(searchParams.get("page")).toBe(String(Number.MAX_SAFE_INTEGER));
  });

  it("leaves defaults out, so equal requests share a cache entry, and asks for the home page's rails", async () => {
    await listProducts();
    await listProducts(catalogQueryParams(parseCatalogQuery({})));
    await listProducts({ deals: true, pageSize: 4 });
    await listProducts({ sort: "reviews", pageSize: 8 });
    expect([0, 1, 2, 3].map((call) => requested(call).search)).toEqual([
      "",
      "",
      "?deals=1&pageSize=4",
      "?sort=reviews&pageSize=8",
    ]);
  });

  it("maps the page: dollars from cents, reviews from reviewCount, status and stock kept", async () => {
    const facets = { types: { headphones: 8, speakers: 3 } };
    fetchMock.mockResolvedValue(json({ items: [speaker, cable], total: 14, page: 2, pageCount: 7, facets }));

    const result = await listProducts({ path: ["electronics"], page: 2 });

    expect(result).toEqual({
      items: [
        {
          id: "11",
          name: "Smart Speaker Mini",
          brand: "Lumen",
          price: 49,
          compareAt: 69,
          rating: 4.2,
          reviews: 3105,
          path: ["electronics", "audio", "speakers"],
          colours: speaker.colours,
          status: "active",
          stock: 25,
        },
        {
          id: "15",
          name: "Braided USB-C Cable, 2 m",
          brand: "Lumen",
          price: 18,
          rating: 4.6,
          reviews: 5120,
          path: ["electronics", "computers", "accessories"],
          status: "active",
          stock: 120,
        },
      ],
      total: 14,
      page: 2,
      pageCount: 7,
      facets,
    });
  });

  it("leaves out a null compareAt, an empty colour list and the fields only the API has", async () => {
    fetchMock.mockResolvedValue(json(page([cable])));
    const [product] = (await listProducts()).items;
    const absent = ["compareAt", "colours", "priceCents", "compareAtCents", "reviewCount", "currency", "imageUrl"];
    for (const field of absent) expect(product).not.toHaveProperty(field);
  });

  it("treats a response that breaks the contract as an outage, not an empty page", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const broken of [
      { ...speaker, priceCents: "49.00" },
      { ...speaker, status: "draft" },
      { ...speaker, id: "../admin" },
      { ...speaker, rating: 7 },
    ]) {
      fetchMock.mockResolvedValueOnce(json(page([broken])));
      await expect(listProducts()).rejects.toBeInstanceOf(ServiceUnavailableError);
    }
    expect(warn).toHaveBeenCalledTimes(4);
  });
});

describe("getProduct", () => {
  it("reads one product by id, archived ones included", async () => {
    fetchMock.mockResolvedValue(json({ ...speaker, status: "archived", stock: 0 }));
    expect(await getProduct("11")).toMatchObject({ id: "11", price: 49, compareAt: 69, status: "archived", stock: 0 });
    expect(requested().pathname).toBe("/api/catalog/products/11");
  });

  it("is undefined for a 404: an unknown id or a draft", async () => {
    fetchMock.mockResolvedValue(json({ error: { code: "not_found", message: "Not found." } }, 404));
    expect(await getProduct("999")).toBeUndefined();
  });

  it("is undefined for a malformed id, without a call", async () => {
    for (const id of ["", "0", "01", "abc", "1.5", "-1", " 1", "1234567890", "../admin", "1/2", "1?x=2"]) {
      expect(await getProduct(id)).toBeUndefined();
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("lets an outage through, so the page reaches its error boundary instead of a 404", async () => {
    fetchMock.mockResolvedValue(json({ error: { code: "db_busy", message: "The database is busy." } }, 503));
    await expect(getProduct("11")).rejects.toBeInstanceOf(ServiceUnavailableError);
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await expect(getProduct("11")).rejects.toBeInstanceOf(ServiceUnavailableError);
  });
});

describe("getProductsByIds", () => {
  it("keeps the order asked, each id once, and lists unknown, draft and malformed ids as missing", async () => {
    fetchMock.mockResolvedValue(json({ items: [cable, speaker], missing: ["999"] }));

    const result = await getProductsByIds(["15", "999", "11", "15", "abc"]);

    expect(requested().pathname).toBe("/api/catalog/products/batch");
    expect(requested().searchParams.get("ids")).toBe("15,999,11");
    expect(result.items.map((product) => product.id)).toEqual(["15", "11"]);
    expect(result.items[1]).toMatchObject({ price: 49, status: "active" });
    expect(result.missing).toEqual(["999", "abc"]);
  });

  it("makes no call when there's no valid id to ask for", async () => {
    expect(await getProductsByIds([])).toEqual({ items: [], missing: [] });
    expect(await getProductsByIds(["abc", "0"])).toEqual({ items: [], missing: ["abc", "0"] });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks for more than 100 ids in calls of at most 100", async () => {
    fetchMock.mockImplementation(async () => json({ items: [], missing: [] }));
    const ids = Array.from({ length: 150 }, (_, i) => String(i + 1));

    const result = await getProductsByIds(ids);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(requested(0).searchParams.get("ids")?.split(",")).toEqual(ids.slice(0, 100));
    expect(requested(1).searchParams.get("ids")?.split(",")).toEqual(ids.slice(100));
    expect(result.missing).toEqual(ids);
  });
});

describe("getDepartmentCounts and countOf", () => {
  it("key the active-product counts by slug path, at every level of the taxonomy", async () => {
    fetchMock.mockResolvedValue(
      json({
        departments: [
          {
            slug: "electronics",
            name: "Electronics",
            featured: true,
            count: 26,
            categories: [
              {
                slug: "audio",
                name: "Audio",
                count: 14,
                subcategories: [
                  { slug: "headphones", name: "Headphones", count: 8 },
                  { slug: "speakers", name: "Speakers", count: 3 },
                ],
              },
              { slug: "cameras", name: "Cameras", count: 2, subcategories: [] },
            ],
          },
          { slug: "toys", name: "Toys", featured: false, count: 0, categories: [] },
        ],
      })
    );

    const counts = await getDepartmentCounts();

    expect(requested().pathname).toBe("/api/catalog/departments");
    expect(requested().search).toBe("");
    expect(countOf(counts, "electronics")).toBe(26);
    expect(countOf(counts, "electronics", "audio")).toBe(14);
    expect(countOf(counts, "electronics", "audio", "headphones")).toBe(8);
    expect(countOf(counts, "electronics", "cameras")).toBe(2);
    expect(countOf(counts, "toys")).toBe(0);
  });

  it("countOf is 0 for a node the API didn't list, prototype keys included", () => {
    const counts = { electronics: 26 };
    expect(countOf(counts, "home")).toBe(0);
    expect(countOf(counts, "electronics", "drones")).toBe(0);
    expect(countOf(counts, "constructor")).toBe(0);
    expect(countOf(counts, "__proto__")).toBe(0);
  });
});

describe("refineSearch", () => {
  it("lists the departments with a match, by slug and count", async () => {
    fetchMock.mockResolvedValue(json({ departments: [{ slug: "electronics", name: "Electronics", count: 9 }] }));
    expect(await refineSearch("headphone")).toEqual([{ slug: "electronics", count: 9 }]);
    expect(requested().pathname).toBe("/api/catalog/search/refine");
    expect(requested().searchParams.get("q")).toBe("headphone");
  });

  it("trims q and cuts it to 100 characters, and makes no call for a blank one", async () => {
    fetchMock.mockImplementation(async () => json({ departments: [] }));
    expect(await refineSearch("   ")).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();

    await refineSearch("  lamp  ");
    await refineSearch("b".repeat(150));
    expect(requested(0).searchParams.get("q")).toBe("lamp");
    expect(requested(1).searchParams.get("q")).toBe("b".repeat(100));
  });
});
