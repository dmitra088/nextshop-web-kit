"use client";

/**
 * A script that runs while the server-rendered HTML is parsed. When React builds the page in the browser instead (Next's
 * error shell for notFound(), for one), a script couldn't run anyway, so it's rendered inert as text/plain rather than
 * tripping React's "Encountered a script tag" error.
 */
export default function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
