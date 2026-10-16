import "server-only";
import { getProduct, type Product } from "../commerce/catalog.js";
import { parseWishlist, WISHLIST_COOKIE } from "../commerce/wishlist.js";
import { readJsonCookie, writeJsonCookie } from "./cookie-store.js";

/** The validated product ids in the `wishlist` cookie, in the order they were saved. */
export const getWishlistIds = (): Promise<string[]> => readJsonCookie(WISHLIST_COOKIE, parseWishlist);

/** The saved products. */
export async function getWishlist(): Promise<Product[]> {
  return (await getWishlistIds()).flatMap((id) => {
    const product = getProduct(id);
    return product ? [product] : [];
  });
}

/**
 * Saves the wishlist (Server Functions only). Ids are validated like a read: unknown and repeated ids are dropped and
 * the first MAX_WISHLIST kept. Returns the ids actually stored.
 */
export async function writeWishlistIds(ids: readonly string[]): Promise<string[]> {
  const stored = parseWishlist(ids);
  await writeJsonCookie(WISHLIST_COOKIE, stored);
  return stored;
}
