/**
 * Where each Library tab was last, for a detail page's back control
 * (back-link.tsx): its address (page, filters, order) and what was typed in
 * its search. Kept in this tab's sessionStorage only, so nothing is asked of
 * the server; a browser that keeps none falls back to the tab's first page.
 */

import type { LibraryTab } from "./library-tabs";

const KEY = "librocat:return";
const RESTORE = "librocat:restore";

type Place = { href?: string; typed?: string };

function all(): Partial<Record<LibraryTab, Place>> {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

/** Remember part of where `tab` is now. */
export function saveReturn(tab: LibraryTab, place: Place) {
  try {
    const saved = all();
    saved[tab] = { ...saved[tab], ...place };
    sessionStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // No storage (a private window, blocked site data): the fallback stands.
  }
}

/** Where `tab` was last, if this browser tab remembers. */
export const readReturn = (tab: LibraryTab): Place | undefined => all()[tab];

/** The back control was used: the tab's search comes back as it was typed. */
export function markRestore(tab: LibraryTab) {
  try {
    sessionStorage.setItem(RESTORE, tab);
  } catch {
    // As above.
  }
}

/** What to type back into `tab`'s search, once, after its back control; else nothing. */
export function takeRestore(tab: LibraryTab): string | undefined {
  try {
    if (sessionStorage.getItem(RESTORE) !== tab) return undefined;
    sessionStorage.removeItem(RESTORE);
    return all()[tab]?.typed || undefined;
  } catch {
    return undefined;
  }
}
