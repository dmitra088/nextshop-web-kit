import ZoneLink from "./zone-link.js";

export type Crumb = { label: string; href: string };

/** "Home / …parents / current". Trails follow taxonomy, not history, so they're the same however the shopper arrived. */
export default function Breadcrumbs({ parents = [], current }: { parents?: Crumb[]; current: string }) {
  const trail = [{ label: "Home", href: "/" }, ...parents];

  return (
    <nav aria-label="Breadcrumb" className="mb-[18px] text-[13px]">
      <ol className="text-subtle flex flex-wrap items-center gap-2">
        {trail.map(({ label, href }) => (
          <li key={href} className="flex items-center gap-2">
            <ZoneLink href={href} className="text-muted hover:text-ink py-0.5 hover:underline">
              {label}
            </ZoneLink>
            <span aria-hidden="true" className="text-faint">
              /
            </span>
          </li>
        ))}
        <li aria-current="page" className="text-ink py-0.5">
          {current}
        </li>
      </ol>
    </nav>
  );
}
