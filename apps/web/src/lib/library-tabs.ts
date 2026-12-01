/** The Library's tabs and its lists' page numbers: the pure parts (library-tabs.tsx, paged.tsx). */

import { LIBRARY, REVIEW } from "./hrefs";

/** The Library's four tabs, in the order the row shows them. */
export type LibraryTab = "needs" | "concepts" | "files" | "history";

/**
 * The tab an address names: Needs you's own page, `?tab=files`, `?tab=history`, and
 * `/dashboard` with no tab named opens on `landing` (the server's pick:
 * Needs you while something waits, else Concepts). Pure.
 */
export function tabOf(pathname: string, tab: string | null, landing: LibraryTab): LibraryTab {
  if (pathname === REVIEW || pathname.startsWith(`${REVIEW}/`)) return "needs";
  if (tab === "files") return "files";
  if (tab === "history") return "history";
  if (pathname === LIBRARY && tab !== "concepts") return landing;
  return "concepts";
}

/** The pages to number: the first, the last, and the ones around `page`; null is a gap. Pure. */
export function pagesAround(page: number, count: number): (number | null)[] {
  const out: (number | null)[] = [];
  for (let p = 1; p <= count; p++) {
    if (p === 1 || p === count || Math.abs(p - page) <= 1) out.push(p);
    else if (out.at(-1) !== null) out.push(null);
  }
  return out;
}
