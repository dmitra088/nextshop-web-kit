"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { departmentOfPath } from "../commerce/catalog.js";
import { categoryHref } from "../commerce/taxonomy.js";
import ZoneLink from "./zone-link.js";

type DepartmentNavLinkProps = { slug: string; children: ReactNode };

/** A department-row link: underlined on its department's category pages and on its products' pages, as in the design. */
export default function DepartmentNavLink({ slug, children }: DepartmentNavLinkProps) {
  const pathname = usePathname() ?? "";
  const href = categoryHref(slug);
  const active = departmentOfPath(pathname) === slug;

  return (
    <ZoneLink
      href={href}
      aria-current={pathname === href ? "page" : active ? "true" : undefined}
      className={`font-medium underline-offset-[6px] ${active ? "underline" : "hover:underline"}`}
    >
      {children}
    </ZoneLink>
  );
}
