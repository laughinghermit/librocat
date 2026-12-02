/**
 * The explorer's addresses and its pure parts (docs/design.md, "The
 * explorer"; docs/cloud.md, "The dashboard"): where each folder and file
 * lives, what an old link becomes, where an address sits in the tree, the
 * words a row is read by, and the map's layout. No request, no React.
 *
 *   /dashboard                         Needs you while something waits, else Concepts
 *   /dashboard/concepts                Concepts' root        (?view=map: the map)
 *   /dashboard/folders/<path>          a folder, at any depth
 *   /dashboard/concepts/<id>           a concept, the file   (?rev=N: that version)
 *   /dashboard/needs[/<group>]         Needs you, a group    (approve, merges, confirm, retire, agent)
 *   /dashboard/needs/<group>/<id>      one item, to decide
 *   /dashboard/files[/<kind>]          Files, one kind
 *   /dashboard/files/<kind>/<id>       a kept file           (`all` when the kind isn't known)
 *   /dashboard/history[/<day>]         History, one day      (YYYY-MM-DD; ?tz= the viewer's minutes behind UTC)
 *   /dashboard/search?q=               what a search found       (&ask=1: with Libro's answer)
 *
 * A list's order is `?sort=` (`oldest`, `name`; none: newest first), its
 * page `?page=`, its next read `?after=` with `?from=`.
 */

const seg = (s: string) => s.split("/").map(encodeURIComponent).join("/");

export const CONCEPTS = "/dashboard/concepts";
export const NEEDS = "/dashboard/needs";
export const FILES = "/dashboard/files";
export const HISTORY = "/dashboard/history";
export const SEARCH = "/dashboard/search";

/** A folder's address; "" is Concepts' root. */
export const folderHref = (path: string) => (path ? `/dashboard/folders/${seg(path)}` : CONCEPTS);

/** The folder an id sits in: its part before the last `/`, "" for none (convex/folders.ts dirOf). */
export function dirOf(id: string): string {
  const slash = id.lastIndexOf("/");
  return slash === -1 ? "" : id.slice(0, slash);
}

/** A folder's own name: its last part. */
export const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** Needs you's groups, in the order it shows them: the server's name, the address's, and the words. */
export const NEED_GROUPS = [
  {
    group: "approve_change",
    slug: "approve",
    label: "Approve changes",
    line: "Changes waiting for someone who can approve them",
  },
  {
    group: "check_merge",
    slug: "merges",
    label: "Check merges",
    line: "Two concepts that say the same thing, with one text drafted from both",
  },
  {
    group: "confirm",
    slug: "confirm",
    label: "Confirm",
    line: "What Libro found: review dates, see-also links, tags, where a concept belongs",
  },
  {
    group: "retire",
    slug: "retire",
    label: "Retire",
    line: "Concepts that look replaced or no longer true",
  },
] as const;
export type NeedGroup = (typeof NEED_GROUPS)[number]["group"];
export type NeedSlug = (typeof NEED_GROUPS)[number]["slug"] | "agent";

/** What waits for an agent: Needs you's last folder. */
export const AGENT_GROUP = {
  slug: "agent",
  label: "Waiting for your agent",
  line: "What an agent writes or checks first, the next time it works",
} as const;

export const needSlug = (group: string): NeedSlug =>
  NEED_GROUPS.find((g) => g.group === group)?.slug ?? "confirm";

export const needGroup = (slug: string | undefined): NeedGroup | undefined =>
  NEED_GROUPS.find((g) => g.slug === slug)?.group;

export const needsHref = (slug?: string, id?: string) =>
  `${NEEDS}${slug ? `/${slug}` : ""}${slug && id ? `/${encodeURIComponent(id)}` : ""}`;

export const filesHref = (kind?: string) => `${FILES}${kind ? `/${encodeURIComponent(kind)}` : ""}`;

/** A kept file's address; `all` when its kind isn't known (the page reads it). */
export const fileHref = (id: string, kind = "all", part?: number) =>
  `${FILES}/${encodeURIComponent(kind)}/${encodeURIComponent(id)}${part && part > 1 ? `?part=${part}` : ""}`;

/** History's address, a day's; `tz` is the viewer's minutes behind UTC (Date#getTimezoneOffset). */
export function historyHref(day?: string, tz?: number): string {
  return `${HISTORY}${day ? `/${day}` : ""}${tz ? `?tz=${tz}` : ""}`;
}

/** A search's address; `ask`: with Libro's answer over what it found (one credit). */
export const searchHref = (q: string, ask = false) =>
  `${SEARCH}?q=${encodeURIComponent(q)}${ask ? "&ask=1" : ""}`;

/**
 * Anywhere the explorer can show, as data: what a link, the tree, and
 * (later) an agent's "show this in the dashboard" all name.
 */
export type Location =
  | { root: "concepts"; folder?: string; file?: string; map?: boolean }
  | { root: "needs"; group?: NeedSlug; item?: string }
  | { root: "files"; kind?: string; file?: string }
  | { root: "history"; day?: string; tz?: number }
  | { root: "search"; q: string; ask?: boolean };

/** The one address of a location: every place the explorer shows has one. Pure. */
export function hrefOf(to: Location): string {
  switch (to.root) {
    case "concepts":
      if (to.file) return `${CONCEPTS}/${seg(to.file)}`;
      return `${folderHref(to.folder ?? "")}${to.map && !to.folder ? "?view=map" : ""}`;
    case "needs":
      return needsHref(to.group, to.item);
    case "files":
      return to.file ? fileHref(to.file, to.kind) : filesHref(to.kind);
    case "history":
      return historyHref(to.day, to.tz);
    case "search":
      return searchHref(to.q, to.ask);
  }
}

// ---- where an address is ----------------------------------------------------

export type Root = "needs" | "concepts" | "files" | "history" | "search";

/** A place in the explorer: its root, and the tree's value for it (`concepts/api/auth`, `files/pdf`). */
export type Place = { root: Root; value: string };

const decoded = (parts: string[]) =>
  parts.map((p) => {
    try {
      return decodeURIComponent(p);
    } catch {
      return p;
    }
  });

/**
 * Where a pathname is in the tree: a folder is itself, a concept is in its
 * folder, a kept file in its kind, a Needs you item in its group. Null off
 * the explorer (Settings), and at `/dashboard`, whose screen says where it
 * landed. Pure.
 */
export function placeOf(pathname: string): Place | null {
  const [, dash, first, ...rest] = decoded(pathname.split("/"));
  if (dash !== "dashboard") return null;
  const path = rest.filter(Boolean);
  if (first === "concepts") {
    const dir = dirOf(path.join("/"));
    return { root: "concepts", value: dir ? `concepts/${dir}` : "concepts" };
  }
  if (first === "folders") return { root: "concepts", value: ["concepts", ...path].join("/") };
  if (first === "needs") return { root: "needs", value: "needs" };
  if (first === "files") {
    const kind = path[0] && path[0] !== "all" ? path[0] : null;
    return { root: "files", value: kind ? `files/${kind}` : "files" };
  }
  if (first === "history") return { root: "history", value: "history" };
  if (first === "search") return { root: "search", value: "" };
  return null;
}

/** A tree value's folder path (`concepts/api/auth` is `api/auth`); null when it isn't a folder. */
export const folderOfValue = (value: string) =>
  value === "concepts" ? "" : value.startsWith("concepts/") ? value.slice(9) : null;

/** The folders above `path`, top first: `a/b/c` gives `a`, `a/b`. */
export function ancestors(path: string): string[] {
  const parts = path.split("/").filter(Boolean);
  return parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join("/"));
}

// ---- old links --------------------------------------------------------------

type Query = Record<string, string | undefined>;

/**
 * Where a Library link from before the explorer goes now, or null when the
 * address is one of today's. `/dashboard/review`, `?tab=`, `?shelf=`,
 * `?view=`, `?group=`, `/dashboard/libro/<id>` and `/dashboard/sources/<id>`
 * all land on the same thing; a filter an old link carried (`kind`, `tag`,
 * `who`, `when`) is dropped, and a search it carried is searched again. Pure.
 */
export function legacyHref(pathname: string, q: Query = {}): string | null {
  const parts = decoded(pathname.split("/")).filter(Boolean);
  const [, first, second] = parts;
  const group = (slug: string | undefined) =>
    NEED_GROUPS.find((g) => g.group === slug || g.slug === slug)?.slug;
  if (first === "review") return needsHref(group(q.group));
  if (first === "libro") return second ? needsHref("approve", second) : NEEDS;
  if (first === "sources") {
    if (!second) return FILES;
    const keep = new URLSearchParams();
    if (q.part) keep.set("part", q.part);
    if (q.done) keep.set("done", q.done);
    return `${fileHref(second)}${keep.size ? `?${keep}` : ""}`;
  }
  const library = parts.length === 1 || (first === "concepts" && parts.length === 2);
  if (!library) return null;
  if (q.tab === "review") return needsHref(group(q.group));
  if (q.tab === "files") return filesHref(q.group);
  if (q.tab === "history")
    return historyHref(/^\d{4}-\d{2}-\d{2}$/.test(q.group ?? "") ? q.group : undefined);
  if (q.q?.trim()) return searchHref(q.q.trim());
  if (q.shelf) return folderHref(q.shelf === "/" ? "" : q.shelf);
  if (q.tab === "concepts" || q.view === "recent" || q.view === "shelves") return CONCEPTS;
  return null;
}

// ---- lists ------------------------------------------------------------------

/** A list's order, as `?sort=` names it: newest first when it names none. */
export type Order = "newest" | "oldest" | "name";
export const orderOf = (sort: string | undefined): Order =>
  sort === "oldest" || sort === "name" ? sort : "newest";

/**
 * What pressing a column's name does to the order: Name sorts A to Z, and
 * pressed again goes back to newest; Changed flips newest and oldest. The
 * column in force says which way its arrow points. Pure.
 */
export function sortOf(column: "name" | "changed", order: Order) {
  if (column === "name") {
    return {
      next: order === "name" ? ("newest" as Order) : ("name" as Order),
      direction: order === "name" ? ("ascending" as const) : null,
    };
  }
  return {
    next: order === "newest" ? ("oldest" as Order) : ("newest" as Order),
    direction:
      order === "newest"
        ? ("descending" as const)
        : order === "oldest"
          ? ("ascending" as const)
          : null,
  };
}

/** `href` in `order`, from its first page. Pure. */
export function withOrder(href: string, order: Order): string {
  const url = new URL(href, "http://x");
  for (const k of ["sort", "page", "after", "from"]) url.searchParams.delete(k);
  if (order !== "newest") url.searchParams.set("sort", order);
  return `${url.pathname}${url.search}`;
}

const n = (x: number) => x.toLocaleString("en-US");
export const counted = (x: number, one: string, many = `${one}s`) =>
  `${n(x)} ${x === 1 ? one : many}`;

/** A folder's row as it's read aloud and by a browser agent: "deploys, folder, 18 concepts". Pure. */
export const folderLabel = (name: string, total: number, noun = "concept") =>
  `${name}, folder, ${counted(total, noun)}`;

/** "Today", "Yesterday", then "Nov 28" (the year too, outside this one), for a day `YYYY-MM-DD` seen on `today`. Pure. */
export function dayLabel(day: string, today: string): string {
  const at = Date.parse(`${day}T00:00:00Z`);
  const now = Date.parse(`${today}T00:00:00Z`);
  if (!Number.isFinite(at)) return day;
  const days = Math.round((now - at) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return new Date(at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }),
    timeZone: "UTC",
  });
}

/** The day (`YYYY-MM-DD`) it is for someone `tz` minutes behind UTC. Pure. */
export const todayFor = (tz: number, now = Date.now()) =>
  new Date(now - tz * 60_000).toISOString().slice(0, 10);

/** `?tz=` as a number of minutes behind UTC, within a day; 0 when it isn't one. Pure. */
export function tzOf(value: string | undefined): number {
  const m = Math.round(Number(value));
  return Number.isFinite(m) && Math.abs(m) <= 14 * 60 ? m : 0;
}

// ---- the map ----------------------------------------------------------------

export type MapNode = { path: string; total: number };
export type MapEdge = { from: string; to: string; count: number };

/** A folder on the map: its centre and radius, in a 1000 × 600 box. */
export type Placed = MapNode & { x: number; y: number; r: number };

export const MAP_BOX = { width: 1000, height: 600 } as const;

/**
 * The map's layout, the same every time for the same folders: no physics.
 * The most connected folder sits in the middle, the rest on an ellipse
 * around it (a second, wider one past twelve), in the order that keeps
 * each beside what it links to most; a circle's area follows its count,
 * within bounds, so the largest is never more than three times the
 * smallest across. Pure.
 */
export function mapLayout(nodes: MapNode[], edges: MapEdge[]): Placed[] {
  if (nodes.length === 0) return [];
  const { width, height } = MAP_BOX;
  const weight = new Map<string, number>(nodes.map((nd) => [nd.path, 0]));
  for (const e of edges) {
    weight.set(e.from, (weight.get(e.from) ?? 0) + e.count);
    weight.set(e.to, (weight.get(e.to) ?? 0) + e.count);
  }
  const most = Math.max(...nodes.map((nd) => nd.total), 1);
  const radius = (total: number) => 20 + 28 * Math.sqrt(Math.max(0, total) / most);
  const ranked = [...nodes].sort(
    (a, b) =>
      (weight.get(b.path) ?? 0) - (weight.get(a.path) ?? 0) ||
      b.total - a.total ||
      (a.path < b.path ? -1 : 1),
  );
  const [hub, ...rest] = ranked as [MapNode, ...MapNode[]];
  if (rest.length === 0) return [{ ...hub, x: width / 2, y: height / 2, r: radius(hub.total) }];
  // Around the hub: each next to the one before it that it shares the most links with.
  const between = (a: string, b: string) =>
    edges.find((e) => (e.from === a && e.to === b) || (e.from === b && e.to === a))?.count ?? 0;
  const ring: MapNode[] = [];
  const left = [...rest];
  while (left.length) {
    const last = ring.at(-1);
    let pick = 0;
    if (last) {
      for (let i = 1; i < left.length; i++) {
        if (
          between(last.path, (left[i] as MapNode).path) >
          between(last.path, (left[pick] as MapNode).path)
        ) {
          pick = i;
        }
      }
    }
    ring.push(...left.splice(pick, 1));
  }
  const INNER = 12;
  const placed: Placed[] = [{ ...hub, x: width / 2, y: height / 2, r: radius(hub.total) }];
  const rings = [ring.slice(0, INNER), ring.slice(INNER)];
  rings.forEach((members, k) => {
    const rx = width * (k === 0 ? 0.33 : 0.45);
    const ry = height * (k === 0 ? 0.33 : 0.44);
    members.forEach((nd, i) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * (i + (k === 0 ? 0 : 0.5))) / members.length;
      placed.push({
        ...nd,
        x: Math.round(width / 2 + rx * Math.cos(angle)),
        y: Math.round(height / 2 + ry * Math.sin(angle)),
        r: k === 0 ? radius(nd.total) : Math.min(radius(nd.total), 28),
      });
    });
  });
  return placed;
}

/** A line's width on the map for `count` links, 1 to 7, the most connected pair the widest. Pure. */
export const edgeWidth = (count: number, most: number) =>
  1 + 6 * Math.sqrt(Math.max(0, count) / Math.max(1, most));
