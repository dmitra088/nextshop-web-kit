import "server-only";
import { cache } from "react";
import { AuthUnavailableError, getSession, type AuthSession } from "../auth/server.js";
import { getCart } from "./cart.js";
import { getWishlistIds } from "./wishlist.js";

export type ShellData = {
  session: AuthSession | null;
  /** auth-service couldn't be asked, so the chrome renders signed out. Protected pages still fail closed. */
  authUnavailable: boolean;
  cartCount: number;
  cartSubtotal: number;
  wishlistCount: number;
};

const isAuthUnavailable = (error: unknown) =>
  error instanceof AuthUnavailableError || (error instanceof Error && error.name === "AuthUnavailableError");

async function sessionForChrome(): Promise<Pick<ShellData, "session" | "authUnavailable">> {
  try {
    return { session: await getSession(), authUnavailable: false };
  } catch (error) {
    if (!isAuthUnavailable(error)) throw error;
    // The header is chrome, not a guard: an auth outage mustn't take down browsing.
    console.warn(`[web-kit] ${(error as Error).message}; rendering the shell signed out.`);
    return { session: null, authUnavailable: true };
  }
}

/** What the storefront chrome needs for this request. Cached per request, like getSession(). */
export const getShellData = cache(async (): Promise<ShellData> => {
  const [{ session, authUnavailable }, cart, wishlist] = await Promise.all([
    sessionForChrome(),
    getCart(),
    getWishlistIds(),
  ]);
  return {
    session,
    authUnavailable,
    cartCount: cart.count,
    cartSubtotal: cart.subtotal,
    wishlistCount: wishlist.length,
  };
});
