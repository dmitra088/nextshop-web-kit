import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { adminLoginHref, healthPath, isAdminPath, isProtected, loginHref, ownerOf, type Zone } from "./zones.js";

const NO_STORE = { "cache-control": "no-store" };

/**
 * Each zone's proxy.ts is `export const proxy = createZoneProxy("<zone>")` plus a literal `config.matcher` (Next only
 * reads matchers written in the file itself). In order:
 *
 * 1. The zone's health path passes.
 * 2. Paths another app owns get a plain 404, so a zone browsed on its own port can't masquerade as the whole site.
 * 3. Protected paths without a Better Auth session cookie get a 307 to the right sign-in page with ?next=.
 *
 * Step 3 only checks that a cookie exists. Pages, Server Actions and Route Handlers must still call requireUser() or
 * requireAdmin(). Sign-in pages are never protected, so a stale cookie can't cause a redirect loop.
 */
export function createZoneProxy(zone: Zone) {
  const health = healthPath(zone);

  return function proxy(request: NextRequest) {
    const { pathname, search } = request.nextUrl;
    if (pathname === health) return NextResponse.next();

    if (ownerOf(pathname) !== zone) {
      return new NextResponse(`Not served by the ${zone} zone.`, {
        status: 404,
        headers: { "content-type": "text/plain; charset=utf-8", ...NO_STORE },
      });
    }

    if (isProtected(pathname) && !getSessionCookie(request)) {
      const next = pathname + search;
      const target = isAdminPath(pathname) ? adminLoginHref(next) : loginHref(next);
      // Next's proxy adapter parses Location without a base URL, so a relative one throws (a 500). Resolved against the
      // request it's absolute, and Next turns a same-host Location back into a relative one before sending it, so the
      // browser stays on the public origin whatever Host or scheme reached this zone.
      return new NextResponse(null, {
        status: 307,
        headers: { location: new URL(target, request.url).toString(), ...NO_STORE },
      });
    }

    return NextResponse.next();
  };
}
