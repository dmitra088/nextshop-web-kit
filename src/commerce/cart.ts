// The cart's pure half: constants, types, validation and pricing. Client-safe. Reading and writing the `cart` cookie
// lives in server/cart.ts.

import { getProduct, type Product } from "./catalog.js";
import { roundMoney } from "./format.js";
import { isRecord } from "./guards.js";

export const CART_COOKIE = "cart";
export const MAX_QTY = 10;
export const TAX_RATE = 0.08;
/** Lines kept per cart. The cookie also has a byte budget, which server/cart.ts enforces on write. */
export const MAX_CART_LINES = 50;

export type CartLine = { productId: string; qty: number; colour?: string };

/** A cart line priced against the catalog. */
export type CartItem = CartLine & { product: Product; lineTotal: number };

export type Cart = {
  lines: CartItem[];
  /** Units, not lines: what the header's "Cart · n" shows. */
  count: number;
  subtotal: number;
  tax: number;
  total: number;
};

export const sameLine = (a: Omit<CartLine, "qty">, b: Omit<CartLine, "qty">) =>
  a.productId === b.productId && a.colour === b.colour;

/** Any input → a whole quantity from 1 to MAX_QTY. */
export const clampQty = (value: unknown) => Math.min(MAX_QTY, Math.max(1, Math.floor(Number(value)) || 1));

/**
 * Validates a cart value, typically JSON read back from the client-controlled cookie. Malformed lines and unknown
 * products are dropped, quantities clamp to 1–MAX_QTY, a colour the product doesn't come in is cleared, repeated
 * product + colour lines merge, and at most MAX_CART_LINES survive.
 */
export function parseCartLines(value: unknown): CartLine[] {
  if (!Array.isArray(value)) return [];
  const lines: CartLine[] = [];
  for (const raw of value) {
    if (!isRecord(raw) || typeof raw.productId !== "string") continue;
    const product = getProduct(raw.productId);
    if (!product) continue;
    const line: CartLine = { productId: product.id, qty: clampQty(raw.qty) };
    const colour = product.colours?.find((c) => c.name === raw.colour)?.name;
    if (colour) line.colour = colour;

    const existing = lines.find((other) => sameLine(other, line));
    if (existing) existing.qty = Math.min(MAX_QTY, existing.qty + line.qty);
    else if (lines.length < MAX_CART_LINES) lines.push(line);
  }
  return lines;
}

export function totalsFor(subtotal: number) {
  const tax = roundMoney(subtotal * TAX_RATE);
  return { subtotal: roundMoney(subtotal), tax, total: roundMoney(subtotal + tax) };
}

/** Prices validated lines against the catalog. Delivery is free on every order, so there's no shipping row. */
export function buildCart(lines: readonly CartLine[]): Cart {
  const items = lines.flatMap((line): CartItem[] => {
    const product = getProduct(line.productId);
    return product ? [{ ...line, product, lineTotal: roundMoney(product.price * line.qty) }] : [];
  });
  return {
    lines: items,
    count: items.reduce((sum, line) => sum + line.qty, 0),
    ...totalsFor(items.reduce((sum, line) => sum + line.lineTotal, 0)),
  };
}
