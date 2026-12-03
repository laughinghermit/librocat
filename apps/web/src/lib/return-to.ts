/**
 * Where each list was last (its page), for the breadcrumb back to it
 * (explorer.tsx CrumbLink): kept in this tab's sessionStorage only, so nothing
 * is asked of the server; a browser that keeps none goes to the list's
 * first page.
 */

const KEY = "librocat:return";

function all(): Record<string, string> {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

const bare = (href: string) => href.split("?")[0] ?? href;

/** Remember where the list at `base` is now (`href`, with its page). */
export function saveReturn(base: string, href: string) {
  try {
    const saved = all();
    if (saved[bare(base)] === href) return;
    saved[bare(base)] = href;
    sessionStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // No storage (a private window, blocked site data): the fallback stands.
  }
}

/** Where the list at `base` was last, if this browser tab remembers. */
export const readReturn = (base: string): string | undefined => all()[bare(base)];
