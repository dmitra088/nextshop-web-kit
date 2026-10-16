"use client";

import { usePathname } from "next/navigation";
import ZoneLink, { type ZoneLinkProps } from "./zone-link.js";

export type ZoneNavLinkProps = Omit<ZoneLinkProps, "className"> & {
  /** Highlight only on an exact match, e.g. the account "Overview" link at /account. */
  exact?: boolean;
  /** Always applied. */
  className?: string;
  /** Added while the link's path is the current page (or, unless `exact`, one of its children). */
  activeClassName?: string;
  inactiveClassName?: string;
};

/**
 * A ZoneLink that knows whether it points at the current page: same-zone paths soft-navigate, others are a full page
 * load, and either way the active state follows usePathname(). A parent link stays highlighted on its child routes, e.g.
 * "/category/electronics" on "/category/electronics/audio".
 */
export default function ZoneNavLink({
  href,
  exact = false,
  className = "underline-offset-4",
  activeClassName = "font-semibold underline",
  inactiveClassName = "hover:underline",
  ...rest
}: ZoneNavLinkProps) {
  const pathname = usePathname() ?? "";
  const isActive = pathname === href || (!exact && pathname.startsWith(`${href}/`));

  return (
    <ZoneLink
      {...rest}
      href={href}
      aria-current={pathname === href ? "page" : isActive ? "true" : undefined}
      className={`${className} ${isActive ? activeClassName : inactiveClassName}`}
    />
  );
}
