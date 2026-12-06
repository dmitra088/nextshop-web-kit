# nextshop-web-kit

[![CI](https://github.com/dmitra088/nextshop-web-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/dmitra088/nextshop-web-kit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

> Part of **[NextShop](https://github.com/dmitra088/nextshop-infra)**: Next.js 16 multi-zone microfrontends with Express 5 + PostgreSQL
> services. [Live demo](https://140-245-254-0.sslip.io) · [Architecture](https://github.com/dmitra088/nextshop-infra/blob/main/docs/architecture.md) ·
> [All eleven repos](https://github.com/dmitra088/nextshop-infra#repos)

`@dmitra088/nextshop-web-kit` is the code the four NextShop Next.js zones (storefront, checkout, account and admin)
share. It holds the Tailwind theme, the route table and per-zone Next config and proxy, Better Auth helpers, the
catalog-service client behind the catalog pages, the mock catalog with its cookie-backed demo stores, and the UI chrome
ported from the original monolith.

It's compiled by `tsc` to ESM in `dist/`, with `.js` extensions on relative imports. Client components start with
`"use client"` and server-only modules `import "server-only"`, so Next's bundler enforces the boundary in every zone.

## What's inside

| Import (`@dmitra088/nextshop-web-kit/…`) | What it is |
|---|---|
| `theme.css` | Tailwind v4 tokens (`@theme`, light and dark), the `dark:` variant on `[data-theme=dark]`, the component classes (`.page .btn .btn-primary .btn-secondary .btn-sm .input .field-label .card .stripes .label-mono .pop`), an `@source` for the kit's own `dist/`, and `html { line-height: normal }` to match the design (so prefer pixel font sizes such as `text-[14px]` over Tailwind's named sizes, which carry their own line-heights) |
| `zones` | The route table (`ZONES`, `SERVICES`) and helpers: `ownerOf`, `zoneOf`, `isSameZone`, `isProtected`, `isAdminPath`, `safeNext`, `loginHref`, `adminLoginHref`, `healthPath`, `currentZone` |
| `next-config` | `withZone(zone, config?)`: the zone's whole `next.config` |
| `proxy` | `createZoneProxy(zone)`: the zone's `proxy.ts` behaviour |
| `auth/roles` | `ADMIN_ROLES`, `hasAdminRole(role)` |
| `auth/client` | `authClient` (Better Auth, same origin, admin plugin), `useSession`, `authErrorMessage` |
| `auth/server` | `getSession`, `requireUser`, `requireAdmin`, `authFetch`, `AuthUnavailableError`, `firstName`, types `SessionUser`, `AuthSession` |
| `api/client` | The transport: `catalogFetch(path)`, `readService(service, request, schema)`, `serviceBaseUrl(service)`, the errors `ServiceError` and `ServiceUnavailableError`, and their guards `isServiceError(error, code?)` and `isServiceUnavailable(error)` |
| `api/catalog` | catalog-service's public reads: `listProducts(params)` with `catalogQueryParams(query, path?)`, `getProduct(id)`, `getProductsByIds(ids)`, `getDepartmentCounts()` with `countOf(counts, ...slugs)`, `refineSearch(q)`, types `ProductListParams`, `ProductPage`, `DepartmentCounts` |
| `commerce/product` | The data-free product: types `Product` (with `status` and `stock`), `ProductStatus`, `Colour`, and `PRODUCT_ID`, `isProductId`, `shortName`, `discountPercent`, `productTaxonomy` |
| `commerce/catalog` · `taxonomy` · `catalog-query` · `format` · `theme` | The 72-product mock catalog for the parts still on demo data (with `departmentOfPath()` for the header's active department, and the product helpers re-exported), the 12-department taxonomy, URL facet queries, formatting (with `fromCents` and `toCents`), and the theme cookie script |
| `commerce/cart` · `checkout` · `orders` · `wishlist` · `guards` | Cookie contracts as pure code: constants, types, validating parsers (`parseCartLines`, `parseCheckout`, `parseOrders`, `parseWishlist`), `SEED_ORDERS` and `seedOrdersFor` |
| `server/cookie-store` · `cart` · `checkout` · `orders` · `wishlist` · `shell` | The demo state stores behind those cookies, plus `getShellData()` for the chrome. Server-only |
| `ui/*` | `root-document`, `storefront-shell`, `site-header`, `site-footer`, `tab-bar`, `departments-menu`, `search-box`, `theme-toggle`, `breadcrumbs`, `department-tiles`, `product-card`, `order-card`, `order-details`, `order-summary`, `submit-button`, `icons`, `inline-script`, `error-content`, `not-found-content`, `zone-link`, `zone-nav-link`, `department-nav-link`, `pop-on-change`, `toast`, `session-keepalive`. `product-card` takes `compact` for the wishlist's card (no rating or compare-at price) |

`commerce/*`, `zones`, `auth/roles`, `auth/client` and every `ui/*` module except `storefront-shell` are safe to
import from client components. `api/*`, `auth/server`, `server/*` and `ui/storefront-shell` are server-only.

## Using it in a zone

Install it with an exact version: `npm install --save-exact @dmitra088/nextshop-web-kit@0.1.0`. The `@dmitra088` scope
resolves to GitHub Packages through the `.npmrc` and `NODE_AUTH_TOKEN`.

**Styles.** `app/globals.css` is just two imports. The theme's own `@source` makes Tailwind scan the kit's compiled
components, wherever npm put the package.

```css
@import "tailwindcss";
@import "@dmitra088/nextshop-web-kit/theme.css";
```

**Next config.** `withZone` sets the zone's `assetPrefix`, `output: "standalone"`, a `deploymentId` of
`<zone>-<GIT_SHA>`, `serverActions.allowedOrigins` from `PUBLIC_URL`, a small `cacheMaxMemorySize`, unoptimized images
for non-default zones, `env.NEXTSHOP_ZONE`, and the tracing root when it runs inside the local workspace.

```ts
// next.config.ts
import { withZone } from "@dmitra088/nextshop-web-kit/next-config";

export default withZone("checkout");
```

**Proxy.** Next only reads a `matcher` written out in `proxy.ts` itself, so each zone writes its own:

```ts
// proxy.ts
import { createZoneProxy } from "@dmitra088/nextshop-web-kit/proxy";

export const proxy = createZoneProxy("checkout");

export const config = {
  matcher: ["/((?!checkout-static/_next/static|checkout-static/_next/image|favicon.ico).*)"],
};
```

The proxy lets the zone's health path through, answers another app's paths with a plain 404, and sends signed-out
visitors on protected paths to `/login?next=…` (or `/admin/login?next=…`). It only checks that a session cookie exists:
pages, Server Actions and Route Handlers must still call `requireUser()` or `requireAdmin()`.

**Root layout.** `next/font` has to run in the app, so the zone passes its font classes in:

```tsx
// app/layout.tsx
import { Geist, Geist_Mono } from "next/font/google";
import RootDocument from "@dmitra088/nextshop-web-kit/ui/root-document";
import "./globals.css";

const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <RootDocument fontClassName={`${sans.variable} ${mono.variable}`}>{children}</RootDocument>;
}
```

**Chrome.** A layout wraps its pages in the storefront shell and chooses which bands to keep:

```tsx
import StorefrontShell from "@dmitra088/nextshop-web-kit/ui/storefront-shell";

export default function CartLayout({ children }: LayoutProps<"/cart">) {
  return (
    <StorefrontShell utilityBar={false} departmentRow={false} footer="reduced">
      {children}
    </StorefrontShell>
  );
}
```

**Links.** Crossing zones has to be a full page load, so zones link with `ZoneLink` and `ZoneNavLink`. They render
`next/link` for paths the current zone serves and a plain `<a>` for everything else. Zones' ESLint configs ban importing
`next/link` directly, and inside the kit only `ui/zone-link.tsx` imports it.

**Catalog client.** Server Components read catalog-service through `api/catalog`; browser code never calls
`/api/catalog`. Each call goes straight to `CATALOG_INTERNAL_URL` with the same `/api/catalog/...` path the gateway
routes. Every answer is checked with zod and converted at the boundary: integer cents become the dollar fields of
`commerce/product`'s `Product`, so `formatPrice` and the `ui/*` components work unchanged.

```tsx
// app/(shop)/products/page.tsx: one page of products and the department rail's counts, in parallel.
import { catalogQueryParams, getDepartmentCounts, listProducts } from "@dmitra088/nextshop-web-kit/api/catalog";

const query = parseCatalogQuery(await searchParams);
const [result, counts] = await Promise.all([listProducts(catalogQueryParams(query)), getDepartmentCounts()]);
```

- `catalogFetch` sends no headers at all: Next puts request headers in the fetch-cache key, so a forwarded cookie would
  give every session its own entry. Reads are cached for 30 s (`next: { revalidate: 30 }`, no tags, since each zone has
  its own cache), so the storefront can lag an admin edit, stock included, by up to 30 s. Each call times out after 5 s.
- `catalogQueryParams` maps a page's URL state so a hand-edited URL never turns into a 400: `min` and `max` dollars go
  out as cents, `q` is cut to 100 characters, and values the API would refuse are left out. `countOf(counts, ...slugs)`
  reads a taxonomy node's count, 0 when the API didn't list it; labels and links still come from `commerce/taxonomy`.
- A failure is one of two errors. A 4xx is a `ServiceError` with the service's `status` and `code` (`getProduct` turns
  a 404 into `undefined`). Unreachable, a timeout, a 5xx or a response that fails its schema is a
  `ServiceUnavailableError`, which a page lets reach its error boundary. Check them with `isServiceError` and
  `isServiceUnavailable`, which compare `error.name` because `instanceof` fails across two copies of web-kit.
- `CATALOG_INTERNAL_URL` is read on every call. In production it's required and an unset value throws, so an accidental
  call at build time fails the build instead of baking in data; elsewhere it falls back to `http://localhost:4001`.
  Pages that read the catalog must render per request.

**Demo state.** Cart, wishlist, checkout progress and placed orders are JSON cookies (`cart`, `wishlist`, `checkout`,
`orders`), shared by every zone on the one origin. Read them with the `server/*` getters in Server Components. Write
them only from Server Actions, with `writeCartLines`, `writeWishlistIds`, `writeCheckout`/`clearCheckout`,
`savePlacedOrder` (id from `nextPlacedOrderId()`) and `clearCart`. Writers re-validate what they're given and keep each
cookie under its caps and a 3.8 KB byte budget. They price and fill products from the mock catalog in
`commerce/catalog` until the cart, wishlist and orders move to order-service.

## Local development

In the workspace (`nextshop-infra` with the other repos cloned inside it), npm links this package into every zone from
`packages/web-kit`. That only works while this package's version satisfies each zone's dependency, which is why the
version is only bumped in a release commit.

```sh
npm run build -w packages/web-kit       # one build of dist/
npm run dev -w packages/web-kit         # tsc --watch; the zones pick up rebuilt dist/
npm run lint -w packages/web-kit
npm run typecheck -w packages/web-kit
npm run test -w packages/web-kit        # vitest: zones, proxy, roles, catalog client and query, cookie parsers
```

The root `npm run dev` builds both kits first and then keeps this one in watch mode.

## Releasing

1. In the release commit, bump the version without touching the workspace: `npm version 0.2.0 --workspaces=false`.
2. Tag the commit `v0.2.0` and push the tag. `release.yml` checks that the tag equals `v` plus the package version,
   then lints, typechecks, tests, builds and publishes to GitHub Packages.
3. Consumers pin exact versions, so update each zone's dependency to the new version and regenerate its lockfile
   (`npm run lock-sync` from the workspace root).

## Repository

- CI (`.github/workflows/ci.yml`) runs lint, typecheck, test and build on pull requests.
- Dependabot opens grouped updates monthly. `better-auth` and the Next/React set move together, and TypeScript stays
  on 6.
- `.gitattributes` keeps every file LF.

## License

[MIT](LICENSE) © 2026 Debjoy Mitra
