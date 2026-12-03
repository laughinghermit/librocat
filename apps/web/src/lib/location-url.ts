/**
 * Anywhere the dashboard's explorer can show, as data, and its one address:
 * what a link, the tree, Ask Libro's replies (convex/librarian.ts), and an
 * agent's `show` (convex/show.ts, the MCP tool) all name. Pure, no React and
 * no request, so Convex imports it too.
 *
 *   /dashboard/concepts                Concepts' root
 *   /dashboard/folders/<path>          a folder, at any depth
 *   /dashboard/concepts/<id>           a concept, the file
 *   /dashboard/needs                   Needs you, one list   (?kind= approve, merges, confirm, retire, agent:
 *                                      that kind alone; ?item=<id>: its row brought out)
 *   /dashboard/needs/<group>/<id>      a change request or a merge, to read before deciding
 *   /dashboard/files[/<kind>]          Files, one kind
 *   /dashboard/files/<kind>/<id>       a kept file, the file (`/files/all/<id>` when its kind
 *                                      isn't known: the page reads it and says)
 *   /dashboard/history                 History's years (?from=&to=YYYY-MM-DD: a year's months, a
 *                                      month's weeks, a week's days, a day's changes; another run
 *                                      of days goes to the period that holds it; ?tz= the viewer's
 *                                      minutes behind UTC; the old ?day= is a span of one day)
 *   /dashboard/history/<day>/<rev>/<id>  a concept as that version left it
 *   /dashboard/search?q=               what a search found   (&ask=1: with Libro's answer)
 *
 * The explorer's own addresses are this function (src/lib/explorer.ts
 * `hrefOf` and its named helpers call it): one builder for both sides.
 */

/** Needs you's groups by their address's name. */
export const NEED_SLUGS = ["approve", "merges", "confirm", "retire", "agent"] as const;
export type NeedSlug = (typeof NEED_SLUGS)[number];

/**
 * The kinds of Needs you item with something to read before deciding (a
 * change's diff, a merge's draft, a replacement's before and after): each
 * opens alone. Every other kind (a tag pair, a see-also link, a review
 * date, a move, retiring) is decided on its row, and has no page.
 */
export const NEED_PAGE_KINDS = ["add", "edit", "delete", "merge", "supersede"] as const;

/** Whether a Needs you item of `kind` opens on a page of its own; else its row is all there is. Pure. */
export const needHasPage = (kind: string): boolean =>
  (NEED_PAGE_KINDS as readonly string[]).includes(kind);

export type Location =
  // `map`: the map of folders, removed 2026-12-02: accepted, and it is Concepts' root.
  | { root: "concepts"; folder?: string; file?: string; map?: boolean }
  // `row`: the item has no page (needHasPage): its address is its group's, with its row brought out.
  // `change`: one change of a request of several: its section on the request's page.
  | { root: "needs"; group?: NeedSlug; item?: string; row?: boolean; change?: string }
  | { root: "files"; kind?: string; file?: string }
  // `from`, `to`: the days the timeline narrows to (a year, a month, a week, a day), inclusive.
  // `day` alone is a span of that one day. `change`: one change of `day`, the concept as that
  // version left it.
  | { root: "history"; day?: string; from?: string; to?: string; tz?: number; change?: string }
  | { root: "search"; q: string; ask?: boolean };

const seg = (s: string) => s.split("/").map(encodeURIComponent).join("/");

/** The address of a location, from the site's root ("/dashboard/..."). Pure. */
export function locationHref(to: Location): string {
  switch (to.root) {
    case "concepts": {
      if (to.file) return `/dashboard/concepts/${seg(to.file)}`;
      const folder = to.folder ? `/dashboard/folders/${seg(to.folder)}` : "/dashboard/concepts";
      return folder;
    }
    case "needs": {
      const id = to.group && to.item ? encodeURIComponent(to.item) : "";
      // Needs you is one list: a kind narrows it, and a row-only item is its row there.
      if (!id) return `/dashboard/needs${to.group ? `?kind=${to.group}` : ""}`;
      if (to.row) return `/dashboard/needs?item=${id}`;
      // One change of a request: its section on the request's one page.
      const change = to.change ? `#${encodeURIComponent(to.change)}` : "";
      return `/dashboard/needs/${to.group}/${id}${change}`;
    }
    case "files": {
      // Its kind unknown, the address says `all`: the page reads the file either way.
      if (to.file) {
        return `/dashboard/files/${encodeURIComponent(to.kind || "all")}/${encodeURIComponent(to.file)}`;
      }
      return `/dashboard/files${to.kind ? `/${encodeURIComponent(to.kind)}` : ""}`;
    }
    case "history": {
      // One timeline, narrowed to a span (`?from=&to=`); a change is a concept at a version.
      if (to.day && to.change) {
        return `/dashboard/history/${to.day}/${seg(to.change)}${to.tz ? `?tz=${to.tz}` : ""}`;
      }
      const from = to.from ?? to.day;
      const q = [
        ...(from ? [`from=${from}`, `to=${to.to ?? from}`] : []),
        ...(to.tz ? [`tz=${to.tz}`] : []),
      ];
      return `/dashboard/history${q.length ? `?${q.join("&")}` : ""}`;
    }
    case "search":
      return `/dashboard/search?q=${encodeURIComponent(to.q)}${to.ask ? "&ask=1" : ""}`;
  }
}

/** The absolute address of a location on `site` (its origin, with or without a trailing slash). Pure. */
export const locationUrl = (site: string, to: Location) =>
  `${site.replace(/\/+$/, "")}${locationHref(to)}`;
