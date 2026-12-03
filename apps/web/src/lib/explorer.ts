/**
 * The explorer's addresses and its pure parts (docs/design.md, "The
 * explorer"; docs/cloud.md, "The dashboard"): where each folder and file
 * lives, what an old link becomes, where an address sits in the tree, the
 * words a row is read by. No request, no React.
 *
 *   /dashboard                         Needs you while something waits, else Concepts
 *   /dashboard/concepts                Concepts' root
 *   /dashboard/folders/<path>          a folder, at any depth
 *   /dashboard/concepts/<id>           a concept, the file   (?rev=N: that version)
 *   /dashboard/needs                   Needs you, one list   (?kind=: one kind; ?item=: a row brought out)
 *   /dashboard/needs/<group>/<id>      a change request or a merge, to read before deciding
 *   /dashboard/files[/<kind>]          Files, one kind
 *   /dashboard/files/<kind>/<id>       a kept file, the file
 *   /dashboard/history                 History, one timeline (?from=&to=YYYY-MM-DD: a year, month, week or day; ?tz=)
 *   /dashboard/history/<day>/<rev>/<id>  a concept as that version left it
 *   /dashboard/search?q=               what a search found       (&ask=1: with Libro's answer)
 *
 * A list's order is `?sort=` (`oldest`, `name`; none: newest first), its
 * page `?page=`, its next read `?after=` with `?from=`.
 */

import { isDay, spanCrumbs, spanOf, wayToPeriod, weekOf } from "./history-periods";
import { type Location, locationHref, NEED_SLUGS, type NeedSlug } from "./location-url";

export type { Location, NeedSlug };

/**
 * The one address of a location: every place the explorer shows has one,
 * built in one function (location-url.ts, which Convex imports too). Every
 * helper below is that function, named for what it's given.
 */
export const hrefOf = locationHref;

export const CONCEPTS = "/dashboard/concepts";
export const NEEDS = "/dashboard/needs";
export const FILES = "/dashboard/files";
export const SEARCH = "/dashboard/search";

/** A folder's address; "" is Concepts' root. */
export const folderHref = (path: string) => hrefOf({ root: "concepts", folder: path || undefined });

/**
 * "Unfiled": Concepts' top level shows only folders, and the concepts in
 * no folder are listed under this one virtual folder, last. A display
 * rule alone: no id changes. Its address is the root's with `?unfiled=1`
 * and its tree value has a colon, so neither can be a real folder's (a
 * folder's address is `/dashboard/folders/<path>`, its value
 * `concepts/<path>`): a real folder named "unfiled" keeps its own.
 */
export const UNFILED = "concepts:unfiled";
export const UNFILED_HREF = `${CONCEPTS}?unfiled=1`;
export const UNFILED_NAME = "Unfiled";
export const UNFILED_LINE = "Concepts not in a folder yet.";

/** A concept's folder as the tree and the breadcrumb show it: its own, else Unfiled. Pure. */
export const folderValueOf = (dir: string) => (dir ? `concepts/${dir}` : UNFILED);

/**
 * The way down to a concept, as its breadcrumb shows it: Concepts, its
 * folders (or Unfiled, for one in no folder), then its title. Pure.
 */
export function conceptCrumbs(id: string, title: string): { label: string; href?: string }[] {
  const dir = dirOf(id);
  const way = dir
    ? [...ancestors(dir), dir].map((p) => ({ label: nameOf(p), href: folderHref(p) }))
    : [{ label: UNFILED_NAME, href: UNFILED_HREF }];
  return [{ label: "Concepts", href: CONCEPTS }, ...way, { label: title }];
}

/** The folder an id sits in: its part before the last `/`, "" for none (convex/folders.ts dirOf). */
export function dirOf(id: string): string {
  const slash = id.lastIndexOf("/");
  return slash === -1 ? "" : id.slice(0, slash);
}

/** A folder's own name: its last part. */
export const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/**
 * Needs you's kinds, A to Z by their words (the one order of names, as
 * the tree and the list show them; "Waiting for your agent", AGENT_GROUP,
 * after them, also A to Z): the server's
 * name, the address's (`?kind=`), the kind's word in the list's Kind
 * column, and the words of a list narrowed to it.
 */
export const NEED_GROUPS = [
  {
    group: "approve_change",
    slug: "approve",
    label: "Change requests",
    line: "Changes waiting for someone who can approve them",
  },
  {
    group: "confirm",
    slug: "confirm",
    label: "Confirm",
    line: "What Libro found: review dates, see-also links, tags, where a concept belongs",
  },
  {
    group: "check_merge",
    slug: "merges",
    label: "Merges",
    line: "Two concepts that say the same thing, with one text drafted from both",
  },
  {
    group: "retire",
    slug: "retire",
    label: "Retire",
    line: "Concepts that look replaced or no longer true",
  },
] as const;
export type NeedGroup = (typeof NEED_GROUPS)[number]["group"];

/** What waits for an agent: the last of Needs you's list. */
export const AGENT_GROUP = {
  slug: "agent",
  label: "Waiting for your agent",
  line: "What an agent writes or checks first, the next time it works",
} as const;

/**
 * Whether the person decides what waits here: an Admin, an Editor while
 * the library doesn't ask for approval (or lets Editors approve); never a
 * Reader. What needs the person is what they decide, and nothing else.
 */
export const decidesHere = (t: { decides: boolean; role: string | null }) =>
  t.decides && t.role !== "reader";

/**
 * How many items need the person: what they decide (convex/explorer.ts
 * tree's `needs.count`, the person's items), none when they decide none.
 * The root's dot and count, the landing, and the list all say this one.
 */
export const needsYou = (t: { decides: boolean; role: string | null; needs: { count: number } }) =>
  decidesHere(t) ? t.needs.count : 0;

/** A kind of Needs you as the tree lists it, under Needs you: `needs/confirm`. */
export const needKindValue = (slug: string) => `needs/${slug}`;

export const needSlug = (group: string): NeedSlug =>
  NEED_GROUPS.find((g) => g.group === group)?.slug ?? "confirm";

export const needGroup = (slug: string | undefined): NeedGroup | undefined =>
  NEED_GROUPS.find((g) => g.slug === slug)?.group;

export const needsHref = (slug?: string, id?: string) =>
  hrefOf({ root: "needs", group: slug as NeedSlug | undefined, item: id });

export const filesHref = (kind?: string) => hrefOf({ root: "files", kind });

/**
 * A kept file's address (it opens alone in the pane, under its kind in the tree);
 * `/files/all/<id>` when its kind isn't known, which reads it and goes there.
 */
export const fileHref = (id: string, kind = "all") => hrefOf({ root: "files", kind, file: id });

/**
 * History's address, narrowed to a span of days (`from`..`to`, inclusive: a year, a month, a
 * week, a day); `tz` is the viewer's minutes behind UTC (Date#getTimezoneOffset).
 */
export const historyHref = (at: { from?: string; to?: string; tz?: number } = {}) =>
  hrefOf({ root: "history", ...at });

/** One change of a day of History: the concept `id` as its version `revision` left it. */
export const changeHref = (day: string, revision: number | string, id: string, tz?: number) =>
  hrefOf({ root: "history", day, tz, change: `${revision}/${id}` });

/** One change of a change request: its section on the request's page (`#<change>`); a request of one is the page. */
export const partHref = (request: string, change: string) =>
  hrefOf({
    root: "needs",
    group: "approve",
    item: request,
    change: change === request ? undefined : change,
  });

/** What a change does to its file, as an editor marks it: M edited, A new, D retired. */
export type ChangeMark = "M" | "A" | "D";
export const changeMark = (kind: string): ChangeMark | undefined =>
  kind === "edit" ? "M" : kind === "add" ? "A" : kind === "delete" ? "D" : undefined;
export const MARK_WORD: Record<ChangeMark, string> = { M: "edited", A: "new", D: "retired" };

/** A search's address; `ask`: with Libro's answer over what it found (one credit). */
export const searchHref = (q: string, ask = false) => hrefOf({ root: "search", q, ask });

/** "Ask Libro" about `q`: its search, asked, with the asker's minutes behind UTC (`tz`) for "today" and "last week". */
export const askHref = (q: string, tz = 0) => `${searchHref(q, true)}${tz ? `&tz=${tz}` : ""}`;

// ---- where an address is ----------------------------------------------------

export type Root = "needs" | "concepts" | "files" | "history" | "search";

/**
 * A place in the explorer: its root, and the tree's value for it. A folder
 * is `concepts/api/auth`, `files/pdf`, a kind of Needs you `needs/confirm`;
 * a file is `concept:<id>`, `file:<id>`, with the folder it's listed under
 * as `parent`.
 */
export type Place = { root: Root; value: string; parent?: string };

const decoded = (parts: string[]) =>
  parts.map((p) => {
    try {
      return decodeURIComponent(p);
    } catch {
      return p;
    }
  });

/**
 * Where a pathname is in the tree: a folder is itself; a file is itself,
 * under its folder (a concept's folder, a kept file's kind, an item's
 * group). Null off the explorer (Settings), and at `/dashboard`, whose
 * screen says where it landed. `search`, the address's query, says what a
 * pathname alone can't: Needs you's kind (`?kind=`) and History's span
 * (`?from=&to=`), so the server marks the right row in its first paint and
 * the screen's `Here` only confirms it. Pure.
 */
export function placeOf(
  pathname: string,
  search?: { get(name: string): string | null } | null,
): Place | null {
  const [, dash, first, ...rest] = decoded(pathname.split("/"));
  if (dash !== "dashboard") return null;
  const path = rest.filter(Boolean);
  if (first === "concepts") {
    if (path.length === 0) return { root: "concepts", value: "concepts" };
    const id = path.join("/");
    const dir = dirOf(id);
    // A concept in no folder is listed under Unfiled.
    return { root: "concepts", value: `concept:${id}`, parent: folderValueOf(dir) };
  }
  if (first === "folders") return { root: "concepts", value: ["concepts", ...path].join("/") };
  if (first === "needs") {
    const [slug, item] = path;
    // The one list; its kind (`?kind=`) and a row brought out (`?item=`) are the screen's to
    // say (Here). An item's own page, or one change of a request, marks its kind.
    if (!slug || !item) {
      const kind = search?.get("kind");
      return kind && (NEED_SLUGS as readonly string[]).includes(kind)
        ? { root: "needs", value: needKindValue(kind), parent: "needs" }
        : { root: "needs", value: "needs" };
    }
    return { root: "needs", value: needKindValue(slug), parent: "needs" };
  }
  if (first === "files") {
    const [slug, file] = path;
    const kind = slug && slug !== "all" ? `files/${slug}` : "files";
    return file
      ? { root: "files", value: `file:${file}`, parent: kind }
      : { root: "files", value: kind };
  }
  if (first === "history") {
    // A version's address names its day: that day is marked under its week, month and year
    // (a span's own screen, `?from=&to=`, says where it is itself).
    const [day] = path;
    if (isDay(day)) {
      return { root: "history", value: `day:${day}`, parent: `week:${weekOf(day).start}` };
    }
    // A span, as history-pane.tsx says it to the tree: its own level, a day under its week.
    const span = spanOf(search?.get("from") ?? undefined, search?.get("to") ?? undefined);
    const steps = spanCrumbs(span);
    const last = steps[steps.length - 1];
    const above = steps[steps.length - 2];
    if (!last?.value || last.value === "history") return { root: "history", value: "history" };
    return last.value.startsWith("day:") && above
      ? { root: "history", value: last.value, parent: above.value }
      : { root: "history", value: last.value };
  }
  if (first === "search") return { root: "search", value: "" };
  return null;
}

/** The folders above a place, top first: a file's own folder and every one over it, a folder's over it. Pure. */
export function wayAbove(place: Place | { value: string; parent?: string } | null): string[] {
  if (!place) return [];
  return place.parent ? wayTo(place.parent) : wayTo(place.value).slice(0, -1);
}

/** The tree values to open on the way down to a folder's value, itself last: `concepts`, `concepts/api`, `concepts/api/auth`. Pure. */
export function wayTo(value: string): string[] {
  if (value === UNFILED) return ["concepts", UNFILED];
  // History's periods: History, the year, the month, the week.
  if (/^(year|month|week):/.test(value)) return wayToPeriod(value);
  if (!value || value.includes(":")) return [];
  const parts = value.split("/");
  return parts.map((_, i) => parts.slice(0, i + 1).join("/"));
}

/** A row of the tree under a folder: a folder (it may hold more) or a file. */
export type TreeNode = {
  value: string;
  href: string;
  name: string;
  /** How it's read aloud and by a browser agent: "Rolling back a bad release, concept". */
  label: string;
  kind: "folder" | "file";
  /** A file's icon: what it is. */
  icon?: "concept" | "file" | "change" | "question" | "revision" | "day";
  /** A folder with something inside: it opens. */
  branch?: boolean;
  /** A change waiting for approval: what it does to the file. */
  mark?: ChangeMark;
  /** What waits for the person here: on a file, 1; on a folder, how many inside. */
  needs?: number;
};

/** What the tree lists under a folder; `more`: the folder holds more than these (its pane lists all `total`). */
export type TreeChildren = {
  nodes: TreeNode[];
  /** `label`: the row's own word ("Older"), in place of "Show all N". */
  more?: { href: string; total: number; label?: string };
};

/** The most files the tree lists under one folder (convex/explorer.ts TREE_FILES). */
export const TREE_FILES = 20;

/** What a green dot says: on a file, "Needs you"; on a folder, how many wait inside. Pure. */
export const needsMark = (n: number | undefined, folder: boolean) =>
  !n ? undefined : folder ? `Needs you: ${n.toLocaleString("en-US")} waiting inside` : "Needs you";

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
  if (q.tab === "history") {
    const day = isDay(q.group) ? q.group : undefined;
    return historyHref(day ? { from: day, to: day } : {});
  }
  if (q.q?.trim()) return searchHref(q.q.trim());
  if (q.shelf) return folderHref(q.shelf === "/" ? "" : q.shelf);
  // `view=map`: the map of folders, removed 2026-12-02; each folder's "Connected to" is the graph.
  if (q.tab === "concepts" || q.view === "recent" || q.view === "shelves" || q.view === "map")
    return CONCEPTS;
  return null;
}

// ---- lists ------------------------------------------------------------------

/**
 * A list's order, as `?sort=` names it: A to Z by name when it names none
 * (the tree's order, the one order of names: @librocat/core/order), Z to A
 * (`name-desc`), newest or oldest change first. `?sort=name`, from before
 * 2026-12-03, is A to Z.
 */
export type Order = "title" | "title-desc" | "newest" | "oldest";
export const orderOf = (sort: string | undefined): Order =>
  sort === "oldest" || sort === "newest" ? sort : sort === "name-desc" ? "title-desc" : "title";

/**
 * What pressing a column's name does to the order: Name flips A to Z and
 * Z to A (A to Z from any other order); Changed flips newest and oldest
 * (newest first from any other). The column in force says which way its
 * arrow points. Pure.
 */
export function sortOf(column: "name" | "changed", order: Order) {
  if (column === "name") {
    return {
      next: order === "title" ? ("title-desc" as Order) : ("title" as Order),
      direction:
        order === "title"
          ? ("ascending" as const)
          : order === "title-desc"
            ? ("descending" as const)
            : null,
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

/** `href` in `order`, from its first page: no `?sort=` for A to Z. Pure. */
export function withOrder(href: string, order: Order): string {
  const url = new URL(href, "http://x");
  for (const k of ["sort", "page", "after", "from"]) url.searchParams.delete(k);
  if (order !== "title") url.searchParams.set("sort", order === "title-desc" ? "name-desc" : order);
  return `${url.pathname}${url.search}`;
}

const n = (x: number) => x.toLocaleString("en-US");
export const counted = (x: number, one: string, many = `${one}s`) =>
  `${n(x)} ${x === 1 ? one : many}`;

/** A folder's row as it's read aloud and by a browser agent: "deploys, folder, 18 concepts". Pure. */
export const folderLabel = (name: string, total: number, noun = "concept") =>
  `${name}, folder, ${counted(total, noun)}`;

/** A concept's row as it's read aloud and by a browser agent: "Rolling back a bad release, concept". Pure. */
export const conceptLabel = (title: string) => `${title}, concept`;

/** A day `YYYY-MM-DD` as its date with its year, "Dec 2, 2026": never "Today" or "Yesterday". Pure. */
export function dayLabel(day: string, _today?: string): string {
  const at = Date.parse(`${day}T00:00:00Z`);
  if (!Number.isFinite(at)) return day;
  return new Date(at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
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
