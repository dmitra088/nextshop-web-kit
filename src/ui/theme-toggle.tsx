"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { applyTheme, preferredTheme, type Theme } from "../commerce/theme.js";
import { MoonIcon, SunIcon } from "./icons.js";

// <html data-theme> is the source of truth: the root document's inline script sets it before first paint and applyTheme
// sets it on toggle. Reading it through a store keeps every toggle on the page in step.
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const getTheme = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

// The server can't know the theme, so it renders no pressed state rather than a wrong one. The icon is swapped by CSS
// and is right from first paint; aria-pressed and the title follow straight after hydration.
const getServerTheme = () => null;

/** The only way to switch themes. Every zone's top bar carries one. */
export default function ThemeToggle() {
  const theme = useSyncExternalStore<Theme | null>(subscribe, getTheme, getServerTheme);

  // When React builds the page in the browser instead of hydrating it (Next's error shell for notFound(), recovery from
  // a root error), the inline script never ran and <html> gets data-theme="light" from the root document's JSX. Put the
  // preferred theme back before paint. On a normal load the attribute already matches, so this changes nothing.
  useLayoutEffect(() => {
    const preferred = preferredTheme();
    if (preferred && preferred !== getTheme()) document.documentElement.dataset.theme = preferred;
  }, []);

  return (
    <button
      type="button"
      onClick={() => applyTheme(getTheme() === "dark" ? "light" : "dark")}
      aria-label="Dark theme"
      aria-pressed={theme ? theme === "dark" : undefined}
      title={theme ? (theme === "dark" ? "Switch to light theme" : "Switch to dark theme") : undefined}
      className="border-line-3 bg-card hover:border-ink flex size-11 flex-none cursor-pointer items-center justify-center rounded-md border md:size-[42px] md:rounded-[5px]"
    >
      <MoonIcon className="size-[19px] dark:hidden" />
      <SunIcon className="hidden size-[19px] dark:block" />
    </button>
  );
}
