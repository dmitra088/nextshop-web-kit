// The route table for the whole site: which app owns which paths. The Caddyfiles in nextshop-infra mirror it and infra
// CI checks they agree. Ownership is by path segment, so "/cart" owns "/cart" and "/cart/x" but not "/cartoon".

export type Zone = "storefront" | "checkout" | "account" | "admin";
export type Service = "auth-service" | "catalog-service" | "order-service";
export type Owner = Zone | Service;

type ZoneConfig = {
  /** Local `next dev` port. In containers every zone listens on 3000. */
  devPort: number;
  /** Where the zone's /_next assets are served; undefined for the default zone. */
  assetPrefix?: string;
  /** Paths the zone owns besides its asset prefix. The default zone owns everything nobody else claims. */
  prefixes: readonly string[];
};

export const ZONES = {
  storefront: { devPort: 3100, prefixes: [] },
  checkout: { devPort: 3101, assetPrefix: "/checkout-static", prefixes: ["/cart", "/checkout", "/order"] },
  account: { devPort: 3102, assetPrefix: "/account-static", prefixes: ["/account"] },
  admin: { devPort: 3103, assetPrefix: "/admin-static", prefixes: ["/admin"] },
} as const satisfies Record<Zone, ZoneConfig>;

export const SERVICES = {
  "auth-service": { devPort: 4000, prefixes: ["/api/auth"], healthPath: "/api/auth/ok" },
  "catalog-service": { devPort: 4001, prefixes: ["/api/catalog"], healthPath: "/api/catalog/healthz" },
  "order-service": { devPort: 4002, prefixes: ["/api/orders"], healthPath: "/api/orders/healthz" },
} as const satisfies Record<Service, { devPort: number; prefixes: readonly string[]; healthPath: string }>;

export const DEFAULT_ZONE: Zone = "storefront";

export const ZONE_NAMES = Object.keys(ZONES) as Zone[];
export const SERVICE_NAMES = Object.keys(SERVICES) as Service[];

/** Paths that need a signed-in user. /cart is public; /admin/login is the admin gate itself. */
const PROTECTED_PREFIXES = ["/checkout", "/order", "/account", "/admin"] as const;
const PUBLIC_EXCEPTIONS = ["/admin/login"] as const;

/** True when `pathname` is `prefix` or sits below it (segment-aware). */
export function underPrefix(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

const pathOnly = (href: string) => {
  const end = href.search(/[?#]/);
  return end === -1 ? href : href.slice(0, end);
};

/** The app that serves a path. Services win over zones because `/api/...` is never a page. */
export function ownerOf(href: string): Owner {
  const pathname = pathOnly(href) || "/";
  for (const service of SERVICE_NAMES) {
    if (SERVICES[service].prefixes.some((prefix) => underPrefix(pathname, prefix))) return service;
  }
  for (const zone of ZONE_NAMES) {
    const config: ZoneConfig = ZONES[zone];
    const owned = config.assetPrefix ? [...config.prefixes, config.assetPrefix] : config.prefixes;
    if (owned.some((prefix) => underPrefix(pathname, prefix))) return zone;
  }
  return DEFAULT_ZONE;
}

/** The zone that renders a page path (service paths aren't pages, so they report the default zone). */
export function zoneOf(href: string): Zone {
  const owner = ownerOf(href);
  return (ZONE_NAMES as string[]).includes(owner) ? (owner as Zone) : DEFAULT_ZONE;
}

/** Relative same-zone page links may soft-navigate; anything else must be a plain <a> (full page load). */
export function isSameZone(href: string, zone: Zone) {
  if (!href.startsWith("/") || href.startsWith("//")) return false;
  return ownerOf(href) === zone;
}

export function isProtected(pathname: string) {
  if (PUBLIC_EXCEPTIONS.some((prefix) => underPrefix(pathname, prefix))) return false;
  return PROTECTED_PREFIXES.some((prefix) => underPrefix(pathname, prefix));
}

export const isAdminPath = (pathname: string) => underPrefix(pathname, "/admin");

/** ASCII control characters. URL parsers strip tab and newline, so "/\t/evil.example" navigates to //evil.example. */
const hasControlCharacter = (value: string) =>
  [...value].some((char) => char.charCodeAt(0) < 0x20 || char.charCodeAt(0) === 0x7f);

/**
 * Same-site paths only, so ?next= can't become an open redirect (e.g. //evil.example, /\evil.example, or one hidden
 * behind a tab or newline).
 */
export function safeNext(value: string | string[] | undefined | null, fallback: string) {
  const next = (Array.isArray(value) ? value[0] : value) ?? "";
  if (hasControlCharacter(next)) return fallback;
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}

const withNext = (path: string, next?: string) => (next ? `${path}?next=${encodeURIComponent(next)}` : path);

export const loginHref = (next?: string) => withNext("/login", next);
export const adminLoginHref = (next?: string) => withNext("/admin/login", next);

/** The zone's asset prefix, or undefined for the default zone. */
export function assetPrefixOf(zone: Zone): string | undefined {
  const config: ZoneConfig = ZONES[zone];
  return config.assetPrefix;
}

/** The health route each zone serves (routed to that zone by the gateway, outside the proxy matcher). */
export function healthPath(zone: Zone) {
  const prefix = assetPrefixOf(zone);
  return prefix ? `${prefix}/healthz` : "/healthz";
}

/** The zone this bundle was built for. `withZone` inlines NEXTSHOP_ZONE at build time. */
export function currentZone(): Zone {
  const zone = process.env.NEXTSHOP_ZONE;
  return zone && (ZONE_NAMES as string[]).includes(zone) ? (zone as Zone) : DEFAULT_ZONE;
}
