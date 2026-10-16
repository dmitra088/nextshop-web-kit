// Two themes, light and dark. Light is the default and the theme toggle in the top bar is the only way to change it; the
// OS color scheme isn't consulted. The choice lives in a cookie that JavaScript can read, unlike the httpOnly ones in
// server/cookie-store.ts. The name is app-specific so a generic "theme" cookie from a parent domain can't shadow it.
// Every zone shares the cookie (one origin), so a choice made in one zone holds in all of them.

export type Theme = "light" | "dark";

export const THEME_COOKIE = "nextshop-theme";
const ONE_YEAR = 60 * 60 * 24 * 365;
const SAVED_THEME = new RegExp(`(?:^|; )${THEME_COOKIE}=(light|dark)(?:;|$)`);

// The theme picked on this page, which outranks the cookie in case the cookie couldn't be written.
let chosen: Theme | null = null;

/**
 * Inlined into <head> by the root document. It runs while the HTML is parsed, so a saved dark theme is in place before
 * first paint. Reading the cookie with cookies() in the root layout instead would opt every route out of static rendering.
 */
export const themeScript = `try{const m=document.cookie.match(${SAVED_THEME});if(m)document.documentElement.dataset.theme=m[1]}catch{}`;

/** Client only. The theme picked on this page or saved by the toggle, or null if there's neither. */
export function preferredTheme(): Theme | null {
  if (chosen) return chosen;
  try {
    return (document.cookie.match(SAVED_THEME)?.[1] as Theme | undefined) ?? null;
  } catch {
    // Sandboxed documents (an iframe without allow-same-origin) throw on any cookie access.
    return null;
  }
}

/** Client only. Switches the page to a theme and saves the choice for later visits. */
export function applyTheme(theme: Theme) {
  chosen = theme;
  document.documentElement.dataset.theme = theme;
  try {
    document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
  } catch {
    // Sandboxed documents can't keep cookies; the choice still holds until the next full page load.
  }
}
