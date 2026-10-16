import "server-only";
import { CHECKOUT_COOKIE, parseCheckout, type CheckoutState } from "../commerce/checkout.js";
import { deleteCookie, readJsonCookie, writeJsonCookie } from "./cookie-store.js";

/** The validated checkout progress in the `checkout` cookie: address and payment, each present only once completed. */
export const getCheckout = (): Promise<CheckoutState> => readJsonCookie(CHECKOUT_COOKIE, parseCheckout);

/**
 * Saves checkout progress (Server Functions only). The state is validated first, so an incomplete address or unknown
 * payment method is dropped rather than stored; returns what was stored.
 */
export async function writeCheckout(state: CheckoutState): Promise<CheckoutState> {
  const stored = parseCheckout(state);
  await writeJsonCookie(CHECKOUT_COOKIE, stored);
  return stored;
}

/** Forgets checkout progress: after an order is placed, and on sign-out (Server Functions only). */
export const clearCheckout = () => deleteCookie(CHECKOUT_COOKIE);
