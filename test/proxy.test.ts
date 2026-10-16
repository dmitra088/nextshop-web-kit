import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { createZoneProxy } from "../src/proxy.js";
import type { Zone } from "../src/zones.js";

const ORIGIN = "http://localhost:3000";

const request = (path: string, cookie?: string) =>
  new NextRequest(`${ORIGIN}${path}`, cookie ? { headers: { cookie } } : undefined);

const run = (zone: Zone, path: string, cookie?: string) => createZoneProxy(zone)(request(path, cookie));

/** NextResponse.next() marks the response so Next carries on to the route. */
const passes = (response: Response) => response.headers.get("x-middleware-next") === "1";

describe("createZoneProxy", () => {
  it("lets each zone's health path through", () => {
    expect(passes(run("storefront", "/healthz"))).toBe(true);
    expect(passes(run("checkout", "/checkout-static/healthz"))).toBe(true);
    expect(passes(run("account", "/account-static/healthz"))).toBe(true);
    expect(passes(run("admin", "/admin-static/healthz"))).toBe(true);
  });

  it("answers another app's paths with a plain 404", async () => {
    const response = run("storefront", "/cart");
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("Not served by the storefront zone.");
    expect(response.headers.get("content-type")).toContain("text/plain");
    expect(response.headers.get("cache-control")).toBe("no-store");

    expect(run("checkout", "/products/1").status).toBe(404);
    expect(await run("checkout", "/products/1").text()).toBe("Not served by the checkout zone.");
    expect(run("storefront", "/api/auth/get-session").status).toBe(404);
    expect(run("account", "/admin/login").status).toBe(404);
    // Another zone's health path is another zone's path.
    expect(run("storefront", "/checkout-static/healthz").status).toBe(404);
  });

  it("serves its own public paths without a session", () => {
    expect(passes(run("storefront", "/"))).toBe(true);
    expect(passes(run("storefront", "/cartoon"))).toBe(true);
    expect(passes(run("checkout", "/cart"))).toBe(true);
    expect(passes(run("admin", "/admin/login"))).toBe(true);
    expect(passes(run("admin", "/admin/login?next=%2Fadmin"))).toBe(true);
  });

  it("sends a signed-out shopper to /login?next= on the request's own origin", () => {
    const response = run("checkout", "/checkout/shipping?from=cart");
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(`${ORIGIN}/login?next=%2Fcheckout%2Fshipping%3Ffrom%3Dcart`);
    expect(response.headers.get("cache-control")).toBe("no-store");

    expect(run("checkout", "/order/1001").headers.get("location")).toBe(`${ORIGIN}/login?next=%2Forder%2F1001`);
    expect(run("account", "/account").headers.get("location")).toBe(`${ORIGIN}/login?next=%2Faccount`);
    expect(run("account", "/account/orders/1001").headers.get("location")).toBe(
      `${ORIGIN}/login?next=%2Faccount%2Forders%2F1001`
    );
  });

  it("builds an absolute Location, which Next's proxy adapter requires (it parses Location with no base URL)", () => {
    const location = run("account", "/account/profile").headers.get("location") ?? "";
    expect(() => new URL(location)).not.toThrow();
    const behindGateway = createZoneProxy("checkout")(new NextRequest("https://d123.cloudfront.net/checkout/review"));
    expect(behindGateway.headers.get("location")).toBe("https://d123.cloudfront.net/login?next=%2Fcheckout%2Freview");
  });

  it("sends a signed-out visitor to /admin/login from admin pages", () => {
    const response = run("admin", "/admin/orders");
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(`${ORIGIN}/admin/login?next=%2Fadmin%2Forders`);
    expect(run("admin", "/admin").headers.get("location")).toBe(`${ORIGIN}/admin/login?next=%2Fadmin`);
  });

  it("lets a request with a session cookie through, over http or https", () => {
    expect(passes(run("checkout", "/checkout/review", "better-auth.session_token=x"))).toBe(true);
    expect(passes(run("account", "/account", "__Secure-better-auth.session_token=x"))).toBe(true);
    expect(passes(run("admin", "/admin/products", "theme=dark; better-auth.session_token=abc.def"))).toBe(true);
  });

  it("ignores cookies that aren't the Better Auth session", () => {
    expect(run("account", "/account", "session_token=x").status).toBe(307);
    expect(run("account", "/account", "cart=%5B%5D; nextshop-theme=dark").status).toBe(307);
    expect(run("account", "/account", "better-auth.session_token=").status).toBe(307);
  });
});
