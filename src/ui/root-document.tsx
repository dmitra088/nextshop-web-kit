import type { ReactNode } from "react";
import { themeScript } from "../commerce/theme.js";
import InlineScript from "./inline-script.js";

type RootDocumentProps = {
  /** The zone's next/font variable classes, e.g. `${geistSans.variable} ${geistMono.variable}` (--font-geist-*). */
  fontClassName: string;
  children: ReactNode;
};

/**
 * The <html> and <body> every zone's root layout (and global-error) renders. The server always renders light; the
 * inline script switches data-theme to the saved theme before first paint, so <html> may differ from what React
 * rendered. next/font has to run in the app, so each zone passes its font classes in.
 */
export default function RootDocument({ fontClassName, children }: RootDocumentProps) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning className={`${fontClassName} h-full antialiased`}>
      {/* eslint-disable-next-line @next/next/no-head-element -- an App Router root layout's <head>; next/head is Pages Router only. */}
      <head>
        <InlineScript html={themeScript} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <a
          href="#main"
          className="focus:bg-card sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded focus:px-4 focus:py-2 focus:shadow"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
