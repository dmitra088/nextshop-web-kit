import Breadcrumbs from "./breadcrumbs.js";
import ThemeToggle from "./theme-toggle.js";
import ZoneLink from "./zone-link.js";

type NotFoundContentProps = {
  /**
   * Rendered without the site chrome, as app/not-found.tsx is (inside the root layout only): brings its own <main>, logo
   * and theme toggle, and drops the breadcrumb and the line promising a header and footer.
   */
  standalone?: boolean;
};

/** The 404 page body. Inside a layout with StorefrontShell (or another header and footer), render it bare. */
export default function NotFoundContent({ standalone = false }: NotFoundContentProps) {
  const body = (
    <div className="page pt-6 pb-10">
      {!standalone && <Breadcrumbs current="Not found" />}
      <div className="flex max-w-[560px] flex-col items-start gap-4 py-[60px]">
        <p className="label-mono tracking-[0.14em]">404</p>
        <h1 className="text-[32px] font-semibold tracking-[-0.02em] text-pretty">We couldn&apos;t find that page.</h1>
        <p className="text-muted text-sm leading-[1.6]">
          It may have moved, or the link may be mistyped.
          {!standalone && " The header and footer stay put so you are never stranded."}
        </p>
        <div className="mt-1 flex flex-wrap gap-3">
          <ZoneLink href="/" className="btn btn-primary">
            Go to the home page
          </ZoneLink>
          <ZoneLink href="/search" className="btn btn-secondary">
            Search products
          </ZoneLink>
        </div>
      </div>
    </div>
  );

  if (!standalone) return body;

  return (
    <main id="main" className="flex-1">
      <div className="page flex items-center justify-between pt-6">
        <ZoneLink href="/" className="text-[19px] font-bold tracking-[-0.02em]">
          NextShop
        </ZoneLink>
        <ThemeToggle />
      </div>
      {body}
    </main>
  );
}
