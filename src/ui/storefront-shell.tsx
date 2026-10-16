import type { ReactNode } from "react";
import { getShellData } from "../server/shell.js";
import SessionKeepAlive from "./session-keepalive.js";
import SiteFooter from "./site-footer.js";
import SiteHeader from "./site-header.js";
import TabBar from "./tab-bar.js";

type StorefrontShellProps = {
  children: ReactNode;
  utilityBar?: boolean;
  departmentRow?: boolean;
  footer?: "full" | "reduced";
};

/**
 * Storefront chrome: header, <main id="main">, footer and the mobile tab bar. Chrome narrows as intent sharpens, so each
 * layout chooses which bands it keeps. An auth-service outage renders the chrome signed out (getShellData).
 */
export default async function StorefrontShell({
  children,
  utilityBar = true,
  departmentRow = true,
  footer = "full",
}: StorefrontShellProps) {
  const { session, cartCount, cartSubtotal, wishlistCount } = await getShellData();

  return (
    <>
      <SiteHeader
        session={session?.user ?? null}
        cartCount={cartCount}
        cartSubtotal={cartSubtotal}
        wishlistCount={wishlistCount}
        utilityBar={utilityBar}
        departmentRow={departmentRow}
      />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter variant={footer} />
      {/* Keeps the footer clear of the fixed tab bar (or the product page's buy bar) on mobile. */}
      <div aria-hidden="true" className="h-[76px] flex-none md:hidden" />
      <TabBar cartCount={cartCount} />
      {/* Server reads never refresh the session, so the browser has to keep it alive. */}
      {session && <SessionKeepAlive />}
    </>
  );
}
