"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import DepartmentsMenu from "./departments-menu.js";
import { BagIcon, HeartIcon, HomeIcon, SearchIcon } from "./icons.js";
import ZoneLink from "./zone-link.js";

/** On mobile the header's six slots become this tab bar, and the department rail becomes the Browse drawer. */
export default function TabBar({ cartCount }: { cartCount: number }) {
  const pathname = usePathname() ?? "";

  // The product page swaps the tab bar for its sticky buy bar.
  if (/^\/products\/[^/]+$/.test(pathname)) return null;

  const browsing = pathname === "/products" || pathname.startsWith("/category/");

  return (
    <nav
      aria-label="Shortcuts"
      className="border-line-2 bg-card fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t pb-2.5 md:hidden"
    >
      <Tab href="/" label="Home" active={pathname === "/"} icon={<HomeIcon className="size-[21px]" />} />
      <DepartmentsMenu trigger="tab" active={browsing} />
      <Tab
        href="/search"
        label="Search"
        active={pathname === "/search"}
        icon={<SearchIcon className="size-[21px]" />}
      />
      <Tab
        href="/account/wishlist"
        label="Saved"
        active={pathname === "/account/wishlist"}
        icon={<HeartIcon className="size-[21px]" />}
      />
      <Tab
        href="/cart"
        label={`Cart · ${cartCount}`}
        active={pathname === "/cart"}
        icon={<BagIcon className="size-[21px]" />}
      />
    </nav>
  );
}

function Tab({ href, label, active, icon }: { href: string; label: string; active: boolean; icon: ReactNode }) {
  return (
    <ZoneLink
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-[58px] flex-col items-center justify-center gap-1.5 px-0.5 py-1.5 text-[10.5px] ${
        active ? "text-ink font-semibold" : "text-subtle"
      }`}
    >
      {icon}
      {label}
    </ZoneLink>
  );
}
