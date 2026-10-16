"use client";

import Form from "next/form";
import { usePathname, useSearchParams } from "next/navigation";
import { currentZone, isSameZone } from "../zones.js";

export function SearchForm({ query = "" }: { query?: string }) {
  // The input drops its own outline, so the ring on the form is the focus indicator: full accent keeps it above 3:1.
  const className =
    "border-ink focus-within:ring-accent flex h-11 min-w-0 flex-1 items-center overflow-hidden rounded-[5px] border-[1.5px] focus-within:ring-2 md:max-w-[622px]";
  const fields = (
    <>
      <input
        // Re-mount when the query changes so the default value follows navigation.
        key={query}
        type="search"
        name="q"
        defaultValue={query}
        aria-label="Search products"
        placeholder="Search 5,000+ products"
        className="placeholder:text-subtle h-full min-w-0 flex-1 bg-transparent px-3.5 text-[14px] outline-none"
      />
      <button
        type="submit"
        className="bg-ink text-on-ink hover:bg-ink-hover h-full cursor-pointer px-4 text-[14px] font-semibold md:px-5"
      >
        Search
      </button>
    </>
  );

  // /search belongs to the storefront. There, next/form navigates client-side; in any other zone a plain GET form does
  // the full page load that crossing zones needs.
  return isSameZone("/search", currentZone()) ? (
    <Form action="/search" role="search" className={className}>
      {fields}
    </Form>
  ) : (
    <form action="/search" method="get" role="search" className={className}>
      {fields}
    </form>
  );
}

/**
 * The header's search slot. On /search it shows the current query, so the header doubles as the refine box. It reads
 * the URL, so render it inside <Suspense fallback={<SearchForm />}>.
 */
export default function SearchBox() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return <SearchForm query={pathname === "/search" ? (searchParams?.get("q") ?? "") : ""} />;
}
