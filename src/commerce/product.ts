// The product's pure half: the domain type the zones and ui/* see, and the helpers that need no catalog data.
// Client-safe. The storefront's catalog pages get products from catalog-service through api/catalog; the 72-product
// mock in commerce/catalog stays only for the parts of the site still on demo data.

import { resolveTaxonomy, type ResolvedTaxonomy } from "./taxonomy.js";

export type Colour = { name: string; hex: string };

/** Drafts are visible to admins only: the public catalog reads return active and archived products. */
export type ProductStatus = "draft" | "active" | "archived";

export type Product = {
  /** An integer identity sent as a string: "1"–"72" for the seed. */
  id: string;
  name: string;
  brand: string;
  price: number;
  /** Original price when the product is on sale. */
  compareAt?: number;
  rating: number;
  reviews: number;
  /** Taxonomy slugs: [department, category, subcategory?]. */
  path: string[];
  /** Absent when the product has none, never []: the product page tests it for truthiness. */
  colours?: Colour[];
  status: ProductStatus;
  /** Units that can be bought now. Up to 30 s old on the storefront; place-order is authoritative. */
  stock: number;
};

/** api.md "Ids": "1" to "999999999". */
export const PRODUCT_ID = /^[1-9]\d{0,8}$/;

/** Checked before an id goes into a service path: a value that fails is "not found" without a call. */
export const isProductId = (value: unknown): value is string => typeof value === "string" && PRODUCT_ID.test(value);

/** Breadcrumbs follow taxonomy, not history: the same trail whether the shopper came from search or browse. */
export const productTaxonomy = (product: Pick<Product, "path">) => resolveTaxonomy(product.path) as ResolvedTaxonomy;

/** "Studio Over-Ear Monitor, matte black" → "Studio Over-Ear Monitor". Takes anything with a name. */
export const shortName = ({ name }: { name: string }) => name.split(",")[0];

export const discountPercent = (product: Pick<Product, "price" | "compareAt">) =>
  product.compareAt ? Math.round((1 - product.price / product.compareAt) * 100) : 0;
