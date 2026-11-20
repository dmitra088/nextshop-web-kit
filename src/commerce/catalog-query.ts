import { products as allProducts, type Product } from "./catalog.js";
import { departments } from "./taxonomy.js";

export const SORTS = {
  relevance: "Most relevant",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
  rating: "Customer rating",
  newest: "Newest",
} as const;

export type SortKey = keyof typeof SORTS;
export type SearchParams = Record<string, string | string[] | undefined>;

export const PAGE_SIZE = 12;

/** Facet state lives in the URL, so every filtered view is shareable and the back button undoes a filter. */
export type CatalogQuery = {
  q: string;
  /** Subcategory slugs (the "Type" facet). */
  types: string[];
  min?: number;
  max?: number;
  rating?: number;
  deals: boolean;
  sort: SortKey;
  page: number;
};

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const positive = (value: string | string[] | undefined) => {
  const n = Number(first(value));
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

export function parseCatalogQuery(params: SearchParams): CatalogQuery {
  const sort = first(params.sort);
  const types = params.type === undefined ? [] : [params.type].flat();
  return {
    q: first(params.q)?.trim() ?? "",
    types,
    min: positive(params.min),
    max: positive(params.max),
    rating: positive(params.rating),
    deals: first(params.deals) === "1",
    // Own keys only: `in` also matches what SORTS inherits (constructor, toString, __proto__), which catalog-service
    // answers with a 400. The API-only "reviews" isn't a key either, so a URL can't ask for it.
    sort: sort && Object.hasOwn(SORTS, sort) ? (sort as SortKey) : "relevance",
    // At least 1: "?page=0.5" is positive but floors to 0, which would slice an empty page.
    page: Math.max(1, Math.floor(positive(params.page) ?? 1)),
  };
}

export function toSearchParams(query: CatalogQuery) {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  for (const type of query.types) params.append("type", type);
  if (query.min) params.set("min", String(query.min));
  if (query.max) params.set("max", String(query.max));
  if (query.rating) params.set("rating", String(query.rating));
  if (query.deals) params.set("deals", "1");
  if (query.sort !== "relevance") params.set("sort", query.sort);
  if (query.page > 1) params.set("page", String(query.page));
  return params;
}

/** A link to this view with some facets changed. Any change other than paging returns to page 1. */
export function hrefWith(pathname: string, query: CatalogQuery, patch: Partial<CatalogQuery>) {
  const search = toSearchParams({ ...query, page: 1, ...patch }).toString();
  return search ? `${pathname}?${search}` : pathname;
}

const searchText = (product: Product) => {
  const department = departments.find((d) => d.slug === product.path[0]);
  const category = department?.categories.find((c) => c.slug === product.path[1]);
  const subcategory = category?.subcategories?.find((s) => s.slug === product.path[2]);
  return [product.name, product.brand, department?.name, category?.name, subcategory?.name].join(" ").toLowerCase();
};

export function matchesQuery(product: Product, q: string) {
  const text = searchText(product);
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => text.includes(term) || text.includes(term.replace(/s$/, "")));
}

const relevance = (product: Product, q: string) => (product.name.toLowerCase().includes(q.toLowerCase()) ? 1 : 0);

const comparators: Record<SortKey, (a: Product, b: Product) => number> = {
  relevance: () => 0,
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
  rating: (a, b) => b.rating - a.rating || b.reviews - a.reviews,
  newest: (a, b) => Number(b.id) - Number(a.id),
};

/** Applies every facet except "Type", so type counts can reflect the other active filters. */
function applyBaseFilters(scope: Product[], query: CatalogQuery) {
  return scope.filter(
    (product) =>
      (!query.q || matchesQuery(product, query.q)) &&
      (!query.min || product.price >= query.min) &&
      (!query.max || product.price <= query.max) &&
      (!query.rating || product.rating >= query.rating) &&
      (!query.deals || product.compareAt !== undefined)
  );
}

export function runCatalogQuery(scope: Product[], query: CatalogQuery) {
  const base = applyBaseFilters(scope, query);
  const filtered = query.types.length ? base.filter((p) => query.types.includes(p.path[2])) : base;

  const sorted =
    query.sort === "relevance" && query.q
      ? [...filtered].sort((a, b) => relevance(b, query.q) - relevance(a, query.q))
      : [...filtered].sort(comparators[query.sort]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const page = Math.min(query.page, pageCount);

  return {
    items: sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    total: sorted.length,
    page,
    pageCount,
    /** Products matching every facet but "Type" — used for the type facet's counts. */
    base,
  };
}

export const searchCatalog = (q: string) => allProducts.filter((product) => matchesQuery(product, q));
