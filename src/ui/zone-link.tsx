import Link from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { currentZone, isSameZone } from "../zones.js";

export type ZoneLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
  children?: ReactNode;
  /** Passed to next/link for same-zone links only. */
  prefetch?: boolean | null;
  replace?: boolean;
  scroll?: boolean;
};

/**
 * The only way zones link to pages. A path served by the current zone soft-navigates through next/link; anything else
 * (another zone, a service, an external URL) is a plain <a> and a full page load, as the multi-zones guide requires.
 * Zones' ESLint configs ban importing next/link directly.
 */
export default function ZoneLink({ href, prefetch, replace, scroll, ...rest }: ZoneLinkProps) {
  if (isSameZone(href, currentZone())) {
    return <Link href={href} prefetch={prefetch} replace={replace} scroll={scroll} {...rest} />;
  }
  return <a href={href} {...rest} />;
}
