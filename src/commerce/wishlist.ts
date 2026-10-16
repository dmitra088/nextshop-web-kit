// The wishlist's pure half. Client-safe. Reading and writing the `wishlist` cookie lives in server/wishlist.ts.

import { getProduct } from "./catalog.js";

export const WISHLIST_COOKIE = "wishlist";
export const MAX_WISHLIST = 100;

/** Validates saved product ids: unknown and repeated ids are dropped, the first MAX_WISHLIST kept in order. */
export function parseWishlist(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids: string[] = [];
  for (const id of value) {
    if (ids.length === MAX_WISHLIST) break;
    if (typeof id === "string" && getProduct(id) && !ids.includes(id)) ids.push(id);
  }
  return ids;
}
