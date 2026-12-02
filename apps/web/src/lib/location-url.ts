/**
 * Anywhere the dashboard's explorer can show, as data, and its one address:
 * what a link, the tree, Ask Libro's replies (convex/librarian.ts), and an
 * agent's `show` (convex/show.ts, the MCP tool) all name. Pure, no React and
 * no request, so Convex imports it too.
 *
 *   /dashboard/concepts                Concepts' root        (?view=map: the map)
 *   /dashboard/folders/<path>          a folder, at any depth
 *   /dashboard/concepts/<id>           a concept, the file
 *   /dashboard/needs[/<group>]         Needs you, a group    (approve, merges, confirm, retire, agent)
 *   /dashboard/needs/<group>/<id>      one item, to decide
 *   /dashboard/files[/<kind>]          Files, one kind
 *   /dashboard/files/<kind>/<id>       a kept file           (`all` when the kind isn't known)
 *   /dashboard/history[/<day>]         History, one day      (YYYY-MM-DD; ?tz= the viewer's minutes behind UTC)
 *   /dashboard/search?q=               what a search found   (&ask=1: with Libro's answer)
 *
 * The same scheme as the explorer's own addresses (src/lib/explorer.ts
 * hrefOf); one of the two should call the other.
 */

/** Needs you's groups by their address's name. */
export const NEED_SLUGS = ["approve", "merges", "confirm", "retire", "agent"] as const;
export type NeedSlug = (typeof NEED_SLUGS)[number];

export type Location =
  | { root: "concepts"; folder?: string; file?: string; map?: boolean }
  | { root: "needs"; group?: NeedSlug; item?: string }
  | { root: "files"; kind?: string; file?: string }
  | { root: "history"; day?: string; tz?: number }
  | { root: "search"; q: string; ask?: boolean };

const seg = (s: string) => s.split("/").map(encodeURIComponent).join("/");

/** The address of a location, from the site's root ("/dashboard/..."). Pure. */
export function locationHref(to: Location): string {
  switch (to.root) {
    case "concepts": {
      if (to.file) return `/dashboard/concepts/${seg(to.file)}`;
      const folder = to.folder ? `/dashboard/folders/${seg(to.folder)}` : "/dashboard/concepts";
      return `${folder}${to.map && !to.folder ? "?view=map" : ""}`;
    }
    case "needs": {
      const group = to.group ? `/${to.group}` : "";
      const item = to.group && to.item ? `/${encodeURIComponent(to.item)}` : "";
      return `/dashboard/needs${group}${item}`;
    }
    case "files": {
      if (to.file) {
        return `/dashboard/files/${encodeURIComponent(to.kind || "all")}/${encodeURIComponent(to.file)}`;
      }
      return `/dashboard/files${to.kind ? `/${encodeURIComponent(to.kind)}` : ""}`;
    }
    case "history":
      return `/dashboard/history${to.day ? `/${to.day}` : ""}${to.tz ? `?tz=${to.tz}` : ""}`;
    case "search":
      return `/dashboard/search?q=${encodeURIComponent(to.q)}${to.ask ? "&ask=1" : ""}`;
  }
}

/** The absolute address of a location on `site` (its origin, with or without a trailing slash). Pure. */
export const locationUrl = (site: string, to: Location) =>
  `${site.replace(/\/+$/, "")}${locationHref(to)}`;
