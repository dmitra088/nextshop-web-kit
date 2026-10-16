import "server-only";
import { buildCart, CART_COOKIE, parseCartLines, type Cart, type CartLine } from "../commerce/cart.js";
import { deleteCookie, fitsInCookie, readJsonCookie, writeJsonCookie } from "./cookie-store.js";

/** The validated lines in the `cart` cookie. */
export const getCartLines = (): Promise<CartLine[]> => readJsonCookie(CART_COOKIE, parseCartLines);

/** The cart priced against the catalog: lines with product and lineTotal, unit count, subtotal, tax and total. */
export async function getCart(): Promise<Cart> {
  return buildCart(await getCartLines());
}

/**
 * Saves the cart (Server Functions and Route Handlers only). Lines are validated like a read: quantities clamp to
 * 1–MAX_QTY, repeats merge, MAX_CART_LINES are kept, and if the cookie would still outgrow its byte budget the newest
 * lines are dropped. Returns the lines actually stored, so an action can tell the shopper when the cart is full.
 */
export async function writeCartLines(lines: readonly CartLine[]): Promise<CartLine[]> {
  const stored = parseCartLines(lines);
  while (stored.length > 0 && !fitsInCookie(CART_COOKIE, stored)) stored.pop();
  await writeJsonCookie(CART_COOKIE, stored);
  return stored;
}

/** Empties the cart, e.g. once an order is placed (Server Functions only). */
export const clearCart = () => deleteCookie(CART_COOKIE);
