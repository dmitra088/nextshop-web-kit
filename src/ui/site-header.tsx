import { Suspense } from "react";
import type { SessionUser } from "../auth/server.js";
import { formatPrice } from "../commerce/format.js";
import { featuredDepartments } from "../commerce/taxonomy.js";
import DepartmentNavLink from "./department-nav-link.js";
import DepartmentsMenu from "./departments-menu.js";
import PopOnChange from "./pop-on-change.js";
import SearchBox, { SearchForm } from "./search-box.js";
import ThemeToggle from "./theme-toggle.js";
import ZoneLink from "./zone-link.js";
import ZoneNavLink from "./zone-nav-link.js";

type SiteHeaderProps = {
  /** The signed-in user (getShellData().session?.user), or null when signed out. */
  session: SessionUser | null;
  cartCount: number;
  cartSubtotal: number;
  wishlistCount: number;
  /** Band A: reassurance and long-tail utility links. */
  utilityBar: boolean;
  /** Band C: six merchandised departments — an editorial shortcut, not the taxonomy. */
  departmentRow: boolean;
};

/** "Priya Nair" → "Priya"; falls back to the address's local part for an account without a name. */
const greetingName = (user: Pick<SessionUser, "name" | "email">) =>
  (user.name?.trim() || user.email.split("@")[0]).split(" ")[0];

/**
 * The global header. Band B holds exactly six slots — departments, logo, search, account, wishlist, cart — and a
 * seventh candidate goes to the department rail or the footer instead. The theme toggle is the one deliberate
 * exception: it's a display setting, not a destination, and the only theme switch has to live in the top bar. It
 * follows the cart on desktop and shares the logo row on mobile. Below 1120px the cart subtotal and the Departments
 * label step aside and the gaps tighten, so search keeps its width.
 *
 * Every link is a ZoneLink: the slots point into all four zones, so most of them are full page loads from any one zone.
 */
export default function SiteHeader({
  session,
  cartCount,
  cartSubtotal,
  wishlistCount,
  utilityBar,
  departmentRow,
}: SiteHeaderProps) {
  return (
    <header className="border-line-1 bg-card border-b">
      {utilityBar && (
        <div className="border-line-1 bg-canvas hidden border-b md:block">
          <div className="page text-muted flex h-[38px] items-center gap-7 text-[12.5px]">
            <span>Free 30-day returns on everything</span>
            <ZoneLink href="/track" className="hover:text-ink ml-auto py-1.5 hover:underline">
              Track order
            </ZoneLink>
            {/* Help and seller pages aren't built yet. */}
            <span>Help</span>
            <span>Sell on NextShop</span>
          </div>
        </div>
      )}

      <div className="page flex flex-wrap items-center gap-3.5 py-3 min-[1120px]:gap-6 md:flex-nowrap">
        <div className="hidden md:block">
          <DepartmentsMenu trigger="button" />
        </div>
        {/* On mobile the logo has a row to itself, and the theme toggle shares it. */}
        <div className="flex basis-full items-center justify-between gap-4 md:basis-auto">
          <ZoneLink href="/" className="text-[19px] font-bold tracking-[-0.02em]">
            NextShop
          </ZoneLink>
          <div className="md:hidden">
            <ThemeToggle />
          </div>
        </div>
        <Suspense fallback={<SearchForm />}>
          <SearchBox />
        </Suspense>

        <div className="ml-auto flex flex-none items-center gap-3.5 min-[1120px]:gap-6">
          {/* Signed out, the account slot is the way in to sign in; Login and Register don't sit in the header. */}
          <ZoneNavLink
            href={session ? "/account" : "/login"}
            className="hidden min-h-11 flex-col justify-center gap-0.5 md:flex"
            activeClassName="[&>span:last-child]:hover:underline"
            inactiveClassName="[&>span:last-child]:hover:underline"
          >
            <span className="text-subtle text-[11.5px]">{session ? `Hello, ${greetingName(session)}` : "Hello"}</span>
            <span className="text-[14px] font-semibold">{session ? "Account" : "Sign in"}</span>
          </ZoneNavLink>
          <ZoneNavLink
            href="/account/wishlist"
            className="hidden min-h-11 flex-col justify-center gap-0.5 md:flex"
            activeClassName="[&>span:last-child]:hover:underline"
            inactiveClassName="[&>span:last-child]:hover:underline"
          >
            <span className="text-subtle text-[11.5px]">Saved</span>
            <span className="text-[14px] font-semibold whitespace-nowrap">Wishlist · {wishlistCount}</span>
          </ZoneNavLink>

          <ZoneLink
            href="/cart"
            aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
            className="border-line-3 bg-card flex size-11 items-center justify-center rounded-md border text-xs font-semibold md:hidden"
          >
            <PopOnChange value={cartCount}>{cartCount}</PopOnChange>
          </ZoneLink>
          <ZoneLink
            href="/cart"
            className="bg-ink text-on-ink hover:bg-ink-hover hidden min-h-11 items-center gap-2.5 rounded-[5px] px-4 py-[11px] md:flex"
          >
            <PopOnChange value={cartCount} className="text-[14px] font-semibold whitespace-nowrap">
              Cart · {cartCount}
            </PopOnChange>
            <span className="text-on-ink-dim hidden text-[14px] font-medium min-[1120px]:inline">
              {formatPrice(cartSubtotal)}
            </span>
          </ZoneLink>
          <div className="hidden md:block">
            <ThemeToggle />
          </div>
        </div>
      </div>

      {departmentRow && (
        <nav aria-label="Departments" className="border-line-1 hidden border-t md:block">
          <ul className="page flex h-[46px] items-center gap-[22px] text-[13.5px]">
            {featuredDepartments.map((department) => (
              <li key={department.slug}>
                <DepartmentNavLink slug={department.slug}>{department.name}</DepartmentNavLink>
              </li>
            ))}
            <li className="ml-auto">
              <ZoneLink href="/products?deals=1" className="text-deal font-semibold hover:underline">
                Today&apos;s deals
              </ZoneLink>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
