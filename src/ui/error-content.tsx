import ThemeToggle from "./theme-toggle.js";
import ZoneLink from "./zone-link.js";

/**
 * What a zone's app/error.tsx and app/global-error.tsx show. Both replace the zone's chrome, so this brings its own logo
 * and theme toggle. `retry` is the prop Next passes to error boundaries, so render this from those client components.
 */
export default function ErrorContent({ retry }: { retry: () => void }) {
  return (
    <main id="main" className="flex-1">
      <div className="page flex items-center justify-between pt-6">
        <ZoneLink href="/" className="text-[19px] font-bold tracking-[-0.02em]">
          NextShop
        </ZoneLink>
        <ThemeToggle />
      </div>
      <div className="page flex flex-col items-start gap-4 py-20">
        <p className="label-mono">Error</p>
        <h1 className="text-[32px] font-semibold tracking-[-0.02em]">Something went wrong.</h1>
        <p className="text-muted text-sm">Try again, or head back to the home page.</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={retry} className="btn btn-primary">
            Try again
          </button>
          <ZoneLink href="/" className="btn btn-secondary">
            Go to the home page
          </ZoneLink>
        </div>
      </div>
    </main>
  );
}
