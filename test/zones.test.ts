import { afterEach, describe, expect, it, vi } from "vitest";
import {
  adminLoginHref,
  currentZone,
  healthPath,
  isAdminPath,
  isProtected,
  isSameZone,
  loginHref,
  ownerOf,
  safeNext,
  SERVICES,
  ZONES,
  zoneOf,
} from "../src/zones.js";

describe("ownerOf", () => {
  it.each([
    ["/", "storefront"],
    ["/products/1", "storefront"],
    ["/category/electronics/audio", "storefront"],
    ["/login?next=%2Fcheckout", "storefront"],
    ["/cart", "checkout"],
    ["/cart/", "checkout"],
    ["/cart?ref=header", "checkout"],
    ["/cart#summary", "checkout"],
    ["/checkout/shipping", "checkout"],
    ["/order/1001", "checkout"],
    ["/account", "account"],
    ["/account/orders/1001", "account"],
    ["/admin", "admin"],
    ["/admin/login", "admin"],
    ["/api/auth/get-session", "auth-service"],
    ["/api/auth", "auth-service"],
    ["/api/catalog/healthz", "catalog-service"],
    ["/api/orders/1001", "order-service"],
  ])("%s → %s", (path, owner) => {
    expect(ownerOf(path)).toBe(owner);
  });

  it("matches by path segment, not by string prefix", () => {
    expect(ownerOf("/cartoon")).toBe("storefront");
    expect(ownerOf("/carts")).toBe("storefront");
    expect(ownerOf("/orders")).toBe("storefront");
    expect(ownerOf("/accounts")).toBe("storefront");
    expect(ownerOf("/administrator")).toBe("storefront");
    expect(ownerOf("/api/authx")).toBe("storefront");
  });

  it("gives each zone its own asset prefix", () => {
    expect(ownerOf("/checkout-static/_next/static/chunks/app.js")).toBe("checkout");
    expect(ownerOf("/account-static/healthz")).toBe("account");
    expect(ownerOf("/admin-static/_next/static/css/app.css")).toBe("admin");
    expect(ownerOf("/_next/static/chunks/app.js")).toBe("storefront");
    expect(ownerOf("/checkout-staticx")).toBe("storefront");
  });

  it("treats an empty path as the home page", () => {
    expect(ownerOf("")).toBe("storefront");
    expect(ownerOf("?q=1")).toBe("storefront");
  });
});

describe("zoneOf", () => {
  it("reports the zone that renders a page", () => {
    expect(zoneOf("/order/1001")).toBe("checkout");
    expect(zoneOf("/account/wishlist")).toBe("account");
    expect(zoneOf("/admin/customers")).toBe("admin");
    expect(zoneOf("/search?q=lamp")).toBe("storefront");
  });

  it("reports the default zone for service paths, which aren't pages", () => {
    expect(zoneOf("/api/auth/ok")).toBe("storefront");
    expect(zoneOf("/api/orders/healthz")).toBe("storefront");
  });
});

describe("isSameZone", () => {
  it("is true only for relative paths the zone serves", () => {
    expect(isSameZone("/products?deals=1", "storefront")).toBe(true);
    expect(isSameZone("/cart", "checkout")).toBe(true);
    expect(isSameZone("/checkout-static/healthz", "checkout")).toBe(true);
    expect(isSameZone("/account/orders/1001#tracking", "account")).toBe(true);
  });

  it("is false across zones, for services and for anything that isn't a relative path", () => {
    expect(isSameZone("/cart", "storefront")).toBe(false);
    expect(isSameZone("/products", "checkout")).toBe(false);
    expect(isSameZone("/cartoon", "checkout")).toBe(false);
    expect(isSameZone("/api/auth/ok", "storefront")).toBe(false);
    expect(isSameZone("//evil.example/products", "storefront")).toBe(false);
    expect(isSameZone("https://evil.example/", "storefront")).toBe(false);
    expect(isSameZone("products", "storefront")).toBe(false);
    expect(isSameZone("#main", "storefront")).toBe(false);
  });
});

describe("isProtected", () => {
  it.each(["/checkout", "/checkout/shipping", "/order/1001", "/account", "/account/profile", "/admin", "/admin/orders"])(
    "%s needs a signed-in user",
    (path) => {
      expect(isProtected(path)).toBe(true);
    }
  );

  it.each(["/", "/cart", "/products/1", "/login", "/track", "/admin/login", "/admin/login/", "/checkout-static/healthz"])(
    "%s is public",
    (path) => {
      expect(isProtected(path)).toBe(false);
    }
  );

  it("keeps the /admin/login exception to that segment", () => {
    expect(isProtected("/admin/loginx")).toBe(true);
    expect(isProtected("/admin/logins")).toBe(true);
  });

  it("matches by segment", () => {
    expect(isProtected("/accounts")).toBe(false);
    expect(isProtected("/orders")).toBe(false);
    expect(isProtected("/checkouts")).toBe(false);
  });
});

describe("isAdminPath", () => {
  it("covers /admin and below only", () => {
    expect(isAdminPath("/admin")).toBe(true);
    expect(isAdminPath("/admin/login")).toBe(true);
    expect(isAdminPath("/administrator")).toBe(false);
    expect(isAdminPath("/account")).toBe(false);
  });
});

describe("safeNext", () => {
  it("keeps same-site paths", () => {
    expect(safeNext("/account", "/")).toBe("/account");
    expect(safeNext("/checkout/shipping?step=2#top", "/")).toBe("/checkout/shipping?step=2#top");
    expect(safeNext(["/account/orders", "/admin"], "/")).toBe("/account/orders");
  });

  it("falls back when there's nothing to use", () => {
    expect(safeNext(undefined, "/account")).toBe("/account");
    expect(safeNext(null, "/account")).toBe("/account");
    expect(safeNext("", "/account")).toBe("/account");
    expect(safeNext([], "/account")).toBe("/account");
  });

  it.each([
    "//evil.example",
    "//evil.example/account",
    "/\\evil.example",
    "https://evil.example",
    "http:/evil.example",
    "javascript:alert(1)",
    "evil.example",
    " /account",
    "/\t/evil.example",
    "/\n/evil.example",
    "/\r\n/evil.example",
    "/\t\\evil.example",
    "/account\u0000",
  ])("rejects %j", (value) => {
    expect(safeNext(value, "/fallback")).toBe("/fallback");
  });
});

describe("login hrefs", () => {
  it("carries ?next= encoded", () => {
    expect(loginHref("/checkout/shipping?x=1")).toBe("/login?next=%2Fcheckout%2Fshipping%3Fx%3D1");
    expect(adminLoginHref("/admin/orders")).toBe("/admin/login?next=%2Fadmin%2Forders");
  });

  it("omits ?next= when there's none", () => {
    expect(loginHref()).toBe("/login");
    expect(adminLoginHref()).toBe("/admin/login");
  });
});

describe("healthPath", () => {
  it("is /healthz for the default zone and under the asset prefix for the others", () => {
    expect(healthPath("storefront")).toBe("/healthz");
    expect(healthPath("checkout")).toBe("/checkout-static/healthz");
    expect(healthPath("account")).toBe("/account-static/healthz");
    expect(healthPath("admin")).toBe("/admin-static/healthz");
  });

  it("routes every zone's health path back to that zone", () => {
    for (const zone of Object.keys(ZONES) as (keyof typeof ZONES)[]) {
      expect(ownerOf(healthPath(zone))).toBe(zone);
    }
  });

  it("routes every service's health path to that service", () => {
    for (const service of Object.keys(SERVICES) as (keyof typeof SERVICES)[]) {
      expect(ownerOf(SERVICES[service].healthPath)).toBe(service);
    }
  });
});

describe("currentZone", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("reads NEXTSHOP_ZONE", () => {
    vi.stubEnv("NEXTSHOP_ZONE", "checkout");
    expect(currentZone()).toBe("checkout");
  });

  it("falls back to the default zone for a missing or unknown value", () => {
    vi.stubEnv("NEXTSHOP_ZONE", "");
    expect(currentZone()).toBe("storefront");
    vi.stubEnv("NEXTSHOP_ZONE", "blog");
    expect(currentZone()).toBe("storefront");
  });
});
