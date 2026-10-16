import "server-only";
import { cookies } from "next/headers";

// Demo persistence (Phase 1): cart, wishlist, checkout progress and placed orders live in JSON cookies, shared by every
// zone because they all sit on one origin. Phase 2 swaps these stores for the catalog and order services.

export { isRecord } from "../commerce/guards.js";

/**
 * Browsers silently drop a cookie whose name and value pass ~4 KB, losing everything in it. Stores keep each cookie under
 * this budget, which leaves headroom for the attributes.
 */
export const MAX_COOKIE_BYTES = 3800;

/** A write that would exceed MAX_COOKIE_BYTES. The store helpers trim before writing, so they never throw this. */
export class CookieTooLargeError extends Error {
  constructor(name: string, bytes: number) {
    super(`Cookie "${name}" would be ${bytes} bytes; the limit is ${MAX_COOKIE_BYTES}.`);
    this.name = "CookieTooLargeError";
  }
}

/** Bytes the cookie takes on the wire. Next percent-encodes the value, so JSON punctuation counts three times. */
export const cookieBytes = (name: string, value: unknown) =>
  name.length + 1 + encodeURIComponent(JSON.stringify(value) ?? "").length;

export const fitsInCookie = (name: string, value: unknown) => cookieBytes(name, value) <= MAX_COOKIE_BYTES;

/** Reads a JSON cookie. Cookies are client-controlled, so callers validate the shape with `parse`. */
export async function readJsonCookie<T>(name: string, parse: (value: unknown) => T): Promise<T> {
  const raw = (await cookies()).get(name)?.value;
  let value: unknown;
  try {
    value = raw ? JSON.parse(raw) : undefined;
  } catch {
    value = undefined;
  }
  return parse(value);
}

/**
 * Writes a JSON cookie: httpOnly, SameSite=Lax, path=/, 30 days, Secure in production. Only callable from a Server
 * Function or Route Handler. Throws CookieTooLargeError rather than letting the browser drop the cookie.
 */
export async function writeJsonCookie(name: string, value: unknown) {
  const bytes = cookieBytes(name, value);
  if (bytes > MAX_COOKIE_BYTES) throw new CookieTooLargeError(name, bytes);
  (await cookies()).set(name, JSON.stringify(value), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30,
  });
}

/** Only callable from a Server Function or Route Handler. */
export async function deleteCookie(name: string) {
  (await cookies()).delete(name);
}
