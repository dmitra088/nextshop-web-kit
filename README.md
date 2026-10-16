# nextshop-web-kit

`@dmitra088/nextshop-web-kit` is the code the four NextShop Next.js zones (storefront, checkout, account and admin)
share. It holds the Tailwind theme, the route table and per-zone Next config and proxy, Better Auth helpers, the mock
catalog with its cookie-backed demo stores, and the UI chrome ported from the original monolith.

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
| `commerce/catalog` · `taxonomy` · `catalog-query` · `format` · `theme` | The 72-product mock catalog (with `departmentOfPath()` for the header's active department), the 12-department taxonomy, URL facet queries, formatting, and the theme cookie script |
| `commerce/cart` · `checkout` · `orders` · `wishlist` · `guards` | Cookie contracts as pure code: constants, types, validating parsers (`parseCartLines`, `parseCheckout`, `parseOrders`, `parseWishlist`), `SEED_ORDERS` and `seedOrdersFor` |
| `server/cookie-store` · `cart` · `checkout` · `orders` · `wishlist` · `shell` | The demo state stores behind those cookies, plus `getShellData()` for the chrome. Server-only |
| `ui/*` | `root-document`, `storefront-shell`, `site-header`, `site-footer`, `tab-bar`, `departments-menu`, `search-box`, `theme-toggle`, `breadcrumbs`, `department-tiles`, `product-card`, `order-card`, `order-details`, `order-summary`, `submit-button`, `icons`, `inline-script`, `error-content`, `not-found-content`, `zone-link`, `zone-nav-link`, `department-nav-link`, `pop-on-change`, `toast`, `session-keepalive`. `product-card` takes `compact` for the wishlist's card (no rating or compare-at price) |

`commerce/*`, `zones`, `auth/roles`, `auth/client` and every `ui/*` module except `storefront-shell` are safe to
import from client components. `auth/server`, `server/*` and `ui/storefront-shell` are server-only.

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

**Demo state.** Cart, wishlist, checkout progress and placed orders are JSON cookies (`cart`, `wishlist`, `checkout`,
`orders`), shared by every zone on the one origin. Read them with the `server/*` getters in Server Components. Write
them only from Server Actions, with `writeCartLines`, `writeWishlistIds`, `writeCheckout`/`clearCheckout`,
`savePlacedOrder` (id from `nextPlacedOrderId()`) and `clearCart`. Writers re-validate what they're given and keep each
cookie under its caps and a 3.8 KB byte budget. Phase 2 replaces these stores with the catalog and order services.

## Local development

In the workspace (`nextshop-infra` with the repos cloned beside it), npm links this package into every zone from
`packages/web-kit`. That only works while this package's version satisfies each zone's dependency, which is why the
version is only bumped in a release commit.

```sh
npm run build -w packages/web-kit       # one build of dist/
npm run dev -w packages/web-kit         # tsc --watch; the zones pick up rebuilt dist/
npm run lint -w packages/web-kit
npm run typecheck -w packages/web-kit
npm run test -w packages/web-kit        # vitest: zones, proxy, roles, catalog query, cookie parsers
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
