import "server-only";
import { z } from "zod";
import type { CatalogQuery, SortKey } from "../commerce/catalog-query.js";
import { fromCents, toCents } from "../commerce/format.js";
import { isProductId, PRODUCT_ID, type Product } from "../commerce/product.js";
import { catalogFetch, isServiceError, readService } from "./client.js";

// catalog-service's public reads (api.md "Public reads") for the storefront's catalog pages, all through catalogFetch.
// Every answer is checked with zod, whose z.object strips unknown keys, so an additive API field never breaks a page
// while a missing or retyped one surfaces as ServiceUnavailableError. Money is converted here, at the boundary:
// integer cents become web-kit's dollar fields, so formatPrice and every ui/* component work unchanged.

/** What listProducts asks for. min and max are dollars, as in the URL; listProducts sends them as cents. */
export type ProductListParams = {
  q?: string;
  /** ["electronics", "audio"] → path=electronics/audio: every product under those leading slugs. */
  path?: string[];
  /** Subcategory slugs, sent as repeated type= values. */
  types?: string[];
  min?: number;
  max?: number;
  rating?: number;
  /** deals=1: products on sale only. */
  deals?: boolean;
  /** "reviews" is API-only (the home page's "Popular right now"), never in the sort select. */
  sort?: SortKey | "reviews";
  page?: number;
  /** 1–48; omitted means 12. */
  pageSize?: number;
};

export type ProductPage = {
  items: Product[];
  total: number;
  /** Clamped by the service: a page past the end answers the last page. */
  page: number;
  /** At least 1. */
  pageCount: number;
  /** The Type facet: subcategory slug → count over every filter but type. Zero counts are left out. */
  facets: { types: Record<string, number> };
};

/** Active-product counts keyed by slug path: "electronics", "electronics/audio", "electronics/audio/headphones". */
export type DepartmentCounts = Readonly<Record<string, number>>;

// GET /products' limits (api.md), so a hand-edited URL is cut down to a request the API accepts instead of a 400.
const MAX_QUERY_LENGTH = 100;
const MAX_TYPES = 20;
const MAX_TYPE_LENGTH = 50;

/** GET /products/batch takes 1 to 100 ids. */
const MAX_BATCH_IDS = 100;

const count = z.number().int().nonnegative();
const cents = z.number().int().nonnegative();

/** api.md's Product as the public reads send it: active or archived, never a draft. */
const productSchema = z.object({
  id: z.string().regex(PRODUCT_ID),
  name: z.string(),
  brand: z.string(),
  priceCents: cents,
  compareAtCents: cents.nullable(),
  // 0–5 is the contract, and stars() can't draw anything outside it.
  rating: z.number().min(0).max(5),
  reviewCount: count,
  path: z.array(z.string()).min(2).max(3),
  colours: z.array(z.object({ name: z.string(), hex: z.string() })),
  status: z.enum(["active", "archived"]),
  stock: count,
});

type ApiProduct = z.infer<typeof productSchema>;

const productListSchema = z.object({
  items: z.array(productSchema),
  total: count,
  page: z.number().int().positive(),
  pageCount: z.number().int().positive(),
  facets: z.object({ types: z.record(z.string(), count) }),
});

const batchSchema = z.object({ items: z.array(productSchema) });

const departmentsSchema = z.object({
  departments: z.array(
    z.object({
      slug: z.string(),
      count,
      categories: z.array(
        z.object({
          slug: z.string(),
          count,
          subcategories: z.array(z.object({ slug: z.string(), count })),
        })
      ),
    })
  ),
});

const refineSchema = z.object({ departments: z.array(z.object({ slug: z.string(), count })) });

/**
 * The API's product as web-kit's: cents become dollars, reviewCount becomes reviews, and a null compareAtCents or an
 * empty colour list leaves the field out, because the product page tests both for truthiness.
 */
function toProduct(product: ApiProduct): Product {
  return {
    id: product.id,
    name: product.name,
    brand: product.brand,
    price: fromCents(product.priceCents),
    ...(product.compareAtCents === null ? {} : { compareAt: fromCents(product.compareAtCents) }),
    rating: product.rating,
    reviews: product.reviewCount,
    path: product.path,
    ...(product.colours.length > 0 ? { colours: product.colours } : {}),
    status: product.status,
    stock: product.stock,
  };
}

const read = <T>(path: string, schema: z.ZodType<T>) => readService("catalog", () => catalogFetch(path), schema);

/** A dollar filter the API can take as cents (a safe integer from 1 up); anything else is left out, not sent. */
function centsFilter(dollars: number | undefined): number | undefined {
  if (dollars === undefined) return undefined;
  const amount = toCents(dollars);
  return Number.isSafeInteger(amount) && amount >= 1 ? dollars : undefined;
}

/**
 * The listProducts request for a catalog page's URL state, mapped so a hand-edited URL never becomes a 400: q is cut
 * to 100 characters; at most 20 type values are kept, without empty, over-long or repeated ones; min and max are left
 * out unless they come to a whole number of cents from 1 up; page stays within the integers the API can parse.
 * `path` is a category page's slugs, already resolved by resolveTaxonomy; /products and /search pass none.
 */
export function catalogQueryParams(query: CatalogQuery, path?: string[]): ProductListParams {
  const types = query.types.filter((type) => type.length > 0 && type.length <= MAX_TYPE_LENGTH);
  return {
    q: query.q.slice(0, MAX_QUERY_LENGTH),
    path,
    types: [...new Set(types)].slice(0, MAX_TYPES),
    min: centsFilter(query.min),
    max: centsFilter(query.max),
    rating: query.rating,
    deals: query.deals,
    sort: query.sort,
    page: Math.min(query.page, Number.MAX_SAFE_INTEGER),
  };
}

/** The query string in a fixed order, without defaults, so equal requests share one fetch-cache entry. */
function productListSearch(params: ProductListParams): string {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.path?.length) search.set("path", params.path.join("/"));
  for (const type of params.types ?? []) search.append("type", type);
  if (params.min !== undefined) search.set("min", String(toCents(params.min)));
  if (params.max !== undefined) search.set("max", String(toCents(params.max)));
  if (params.rating !== undefined) search.set("rating", String(params.rating));
  if (params.deals) search.set("deals", "1");
  if (params.sort && params.sort !== "relevance") search.set("sort", params.sort);
  if (params.page !== undefined && params.page > 1) search.set("page", String(params.page));
  if (params.pageSize !== undefined) search.set("pageSize", String(params.pageSize));
  return search.toString();
}

/**
 * GET /api/catalog/products: one page of active products, with the Type facet's counts. Behind /products,
 * /category/..., /search (each through catalogQueryParams) and the home page's rails.
 */
export async function listProducts(params: ProductListParams = {}): Promise<ProductPage> {
  const search = productListSearch(params);
  const body = await read(`/api/catalog/products${search ? `?${search}` : ""}`, productListSchema);
  return { ...body, items: body.items.map(toProduct) };
}

/**
 * GET /api/catalog/products/:id, for the product page and its generateMetadata (the fetch cache serves the second
 * call). Active and archived products come back with their status and stock. A draft, an unknown id and a malformed
 * one are all undefined; a malformed id makes no call.
 */
export async function getProduct(id: string): Promise<Product | undefined> {
  if (!isProductId(id)) return undefined;
  try {
    return toProduct(await read(`/api/catalog/products/${encodeURIComponent(id)}`, productSchema));
  } catch (error) {
    if (isServiceError(error) && error.status === 404) return undefined;
    throw error;
  }
}

/**
 * GET /api/catalog/products/batch, for product cards by id: active and archived products in the order asked, each
 * once. Unknown ids and drafts are in `missing`, and so are malformed ids, which are never sent. More than 100 ids
 * go out as several calls.
 */
export async function getProductsByIds(ids: readonly string[]): Promise<{ items: Product[]; missing: string[] }> {
  const unique = [...new Set(ids)];
  const valid = unique.filter(isProductId);
  const batches: string[][] = [];
  for (let start = 0; start < valid.length; start += MAX_BATCH_IDS) {
    batches.push(valid.slice(start, start + MAX_BATCH_IDS));
  }
  const answers = await Promise.all(
    batches.map((batch) => {
      const search = new URLSearchParams({ ids: batch.join(",") });
      return read(`/api/catalog/products/batch?${search}`, batchSchema);
    })
  );
  // `missing` is worked out from what came back, which also covers the malformed ids that were never sent.
  const found = new Map(answers.flatMap(({ items }) => items).map((item) => [item.id, toProduct(item)]));
  return {
    items: unique.flatMap((id) => found.get(id) ?? []),
    missing: unique.filter((id) => !found.has(id)),
  };
}

/**
 * GET /api/catalog/departments: active-product counts at every level of the taxonomy. Only the counts come from the
 * API; labels, order and links stay with the static taxonomy in commerce/taxonomy.
 */
export async function getDepartmentCounts(): Promise<DepartmentCounts> {
  const { departments } = await read("/api/catalog/departments", departmentsSchema);
  const counts: [string, number][] = [];
  for (const department of departments) {
    counts.push([department.slug, department.count]);
    for (const category of department.categories) {
      const categoryPath = `${department.slug}/${category.slug}`;
      counts.push([categoryPath, category.count]);
      for (const subcategory of category.subcategories) {
        counts.push([`${categoryPath}/${subcategory.slug}`, subcategory.count]);
      }
    }
  }
  return Object.fromEntries(counts);
}

/** The count at a taxonomy node, such as countOf(counts, "electronics", "audio"); 0 for a node the API didn't list. */
export const countOf = (counts: DepartmentCounts, ...slugs: string[]): number => {
  const key = slugs.join("/");
  return Object.hasOwn(counts, key) ? counts[key] : 0;
};

/**
 * GET /api/catalog/search/refine: the departments with at least one active product matching q (no other filter), in
 * taxonomy order, for /search's "Refine within" rail. An empty list means nothing matched. A blank q makes no call.
 */
export async function refineSearch(q: string): Promise<{ slug: string; count: number }[]> {
  const term = q.trim().slice(0, MAX_QUERY_LENGTH);
  if (!term) return [];
  const { departments } = await read(`/api/catalog/search/refine?${new URLSearchParams({ q: term })}`, refineSchema);
  return departments;
}
