import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { adminLoginHref, loginHref } from "../zones.js";
import { hasAdminRole } from "./roles.js";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
  role?: string | null;
  banned?: boolean | null;
  createdAt: string;
};

export type AuthSession = {
  user: SessionUser;
  session: { id: string; userId: string; expiresAt: string };
};

/** auth-service is down, slow or rate-limiting: show an error, never treat it as "signed out". */
export class AuthUnavailableError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "AuthUnavailableError";
  }
}

const publicUrl = () => process.env.PUBLIC_URL || "http://localhost:3000";
const authUrl = () => process.env.AUTH_INTERNAL_URL || "http://localhost:4000";

/**
 * Calls auth-service from server code on behalf of the current request. It forwards the browser's cookies and the
 * gateway's X-Forwarded-For (so Better Auth rate-limits per shopper, not per zone), and sends Origin = PUBLIC_URL,
 * which Better Auth requires on any cookie-carrying non-GET request. Prefer browser calls through authClient for
 * mutations; use this only when a server-side call can't be avoided.
 */
export async function authFetch(path: string, init: RequestInit = {}) {
  const incoming = await headers();
  const outgoing = new Headers(init.headers);
  const cookie = incoming.get("cookie");
  if (cookie) outgoing.set("cookie", cookie);
  const forwardedFor = incoming.get("x-forwarded-for");
  if (forwardedFor) outgoing.set("x-forwarded-for", forwardedFor);
  outgoing.set("origin", publicUrl());
  return fetch(new URL(path, authUrl()), {
    ...init,
    headers: outgoing,
    cache: "no-store",
    signal: init.signal ?? AbortSignal.timeout(5000),
  });
}

/**
 * The signed-in user for this request, or null. Cached per request, so a layout and its page share one call.
 * `disableRefresh=true` keeps this read-only: a server-side refresh would set a cookie nobody receives. The browser
 * renews the cookie through <SessionKeepAlive />.
 */
export const getSession = cache(async (): Promise<AuthSession | null> => {
  const cookie = (await headers()).get("cookie");
  if (!cookie || !cookie.includes("session_token")) return null;

  let response: Response;
  try {
    response = await authFetch("/api/auth/get-session?disableRefresh=true");
  } catch (error) {
    throw new AuthUnavailableError("auth-service is unreachable", { cause: error });
  }
  if (response.status === 429 || response.status >= 500) {
    throw new AuthUnavailableError(`auth-service responded ${response.status}`);
  }
  if (!response.ok) return null;

  const data = (await response.json()) as AuthSession | null;
  return data?.user ? data : null;
});

/** Call at the top of every protected page, Server Action and Route Handler. A layout check alone is not a guard. */
export async function requireUser(next?: string): Promise<AuthSession> {
  const session = await getSession();
  if (!session) redirect(loginHref(next));
  return session;
}

/** Like requireUser, for /admin. A signed-in non-admin lands on /admin/login's "no admin access" state, not in a loop. */
export async function requireAdmin(next?: string): Promise<AuthSession> {
  const session = await getSession();
  if (!session) redirect(adminLoginHref(next));
  if (!hasAdminRole(session.user.role)) {
    const target = adminLoginHref(next);
    redirect(`${target}${target.includes("?") ? "&" : "?"}error=forbidden`);
  }
  return session;
}

export const firstName = (user: Pick<SessionUser, "name" | "email">) =>
  (user.name || user.email.split("@")[0]).split(" ")[0];
