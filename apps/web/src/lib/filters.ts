/**
 * The Library tabs' one filter shape, pure (library-toolbar.tsx draws it):
 * a Kind and a Who, each any number of values, a date (lib/dates.ts), and
 * the order. In the address: `?kind=a,b&who=x&when=week&sort=oldest`.
 * Within a section the values are OR, across sections AND, and a section
 * with nothing picked is all. Older links still filter: Concepts'
 * `?type=Decision` is a Kind.
 */

import { type DatePick, dateQuery, dateRange, inRange, parseDate } from "./dates";

export type Facet = "kind" | "who" | "shelf";

/** What's picked: each section's values (none: all), the date (none: any), and the order. */
export type Selection = {
  kind: string[];
  who: string[];
  /** Needs you's Shelf: its concepts' shelves, as the address has them ("/" for General). */
  shelf: string[];
  date: DatePick | null;
  oldest: boolean;
};

export const NONE: Selection = { kind: [], who: [], shelf: [], date: null, oldest: false };

/** The address's keys for the filters, and for every list's page, which a new filter resets. */
export const FILTER_KEYS = [
  "kind",
  "who",
  "shelf",
  "type",
  "when",
  "since",
  "until",
  "tz",
  "sort",
] as const;
export const PAGE_KEYS = ["page", "fpage", "rpage", "hpage", "gpage", "apage"] as const;

/** A list's values from the address: comma-separated, trimmed, each once. */
export function parseList(value: string | null | undefined): string[] {
  if (!value) return [];
  const out: string[] = [];
  for (const part of value.split(",")) {
    const v = part.trim();
    if (v && !out.includes(v)) out.push(v);
  }
  return out;
}

type Params = URLSearchParams | Record<string, string | string[] | undefined>;

const read = (params: Params, key: string): string | undefined => {
  if (params instanceof URLSearchParams) return params.get(key) ?? undefined;
  const v = params[key];
  return Array.isArray(v) ? v.join(",") : v;
};

/**
 * The selection an address names. Kinds are lowercase (`missing`, `decision`);
 * who as written. An old `type=` (Concepts' one type) joins the kinds.
 */
export function parseSelection(params: Params): Selection {
  const kind = parseList(read(params, "kind")).map((k) => k.toLowerCase());
  for (const t of parseList(read(params, "type"))) {
    const k = t.toLowerCase();
    if (!kind.includes(k)) kind.push(k);
  }
  return {
    kind,
    who: parseList(read(params, "who")),
    shelf: parseList(read(params, "shelf")),
    date: parseDate((key) => read(params, key)),
    oldest: read(params, "sort") === "oldest",
  };
}

/** The selection as the address carries it, commas plain: `kind=a,b&who=x&when=week&sort=oldest`. */
export function selectionQuery(sel: Selection): string {
  const parts: string[] = [];
  const list = (vs: string[]) => vs.map(encodeURIComponent).join(",");
  if (sel.kind.length) parts.push(`kind=${list(sel.kind)}`);
  if (sel.who.length) parts.push(`who=${list(sel.who)}`);
  if (sel.shelf.length) parts.push(`shelf=${list(sel.shelf)}`);
  if (sel.date) parts.push(dateQuery(sel.date));
  if (sel.oldest) parts.push("sort=oldest");
  return parts.join("&");
}

/**
 * `href` with its filters and its pages replaced by `sel`'s (a new filter
 * starts each list on its first page); every other key kept.
 */
export function withSelection(href: string, sel: Selection): string {
  const url = new URL(href, "http://x");
  for (const k of [...FILTER_KEYS, ...PAGE_KEYS]) url.searchParams.delete(k);
  const rest = url.searchParams.toString();
  const query = [rest, selectionQuery(sel)].filter(Boolean).join("&");
  return `${url.pathname}${query ? `?${query}` : ""}`;
}

/**
 * Each facet's values on a row (none: the row has none, and a pick in that
 * section leaves it out), and `at`, the row's moment, for the date.
 */
export type Facets<T> = Partial<Record<Facet, (row: T) => string[]>> & {
  at?: (row: T) => number | undefined;
};

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Whether `row` is in: OR within a section, AND across, an empty section is all. */
export function matchesSelection<T>(row: T, sel: Selection, facets: Facets<T>): boolean {
  return (["kind", "who", "shelf"] as const).every((f) => {
    const picked = sel[f];
    const of = facets[f];
    if (picked.length === 0 || !of) return true;
    const values = of(row);
    return picked.some((p) => values.some((v) => same(v, p)));
  });
}

/** The rows a selection keeps: its sections, and its date over each row's moment (`facets.at`). */
export function applySelection<T>(
  rows: T[],
  sel: Selection,
  facets: Facets<T>,
  now = Date.now(),
): T[] {
  const range = dateRange(sel.date, now);
  const at = facets.at;
  return rows.filter((r) => matchesSelection(r, sel, facets) && (!at || inRange(at(r), range)));
}

/** A section's option: its value, its word, and how many rows it has (none: not counted). */
export type Option = { value: string; label: string; count?: number };

/**
 * A section's options from the rows: each value with how many rows have it,
 * most first; `label` words a value. A picked value with no rows stays, at 0.
 */
export function optionsOf<T>(
  rows: T[],
  of: (row: T) => string[],
  picked: string[] = [],
  label: (value: string) => string = (v) => v,
): Option[] {
  const counts = new Map<string, number>();
  for (const r of rows) for (const v of new Set(of(r))) counts.set(v, (counts.get(v) ?? 0) + 1);
  for (const p of picked) if (![...counts.keys()].some((v) => same(v, p))) counts.set(p, 0);
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([value, count]) => ({ value, label: label(value), count }));
}

/** The options to show: those with rows, and those picked even when empty. */
export const shownOptions = (options: Option[], picked: string[]) =>
  options.filter((o) => o.count !== 0 || picked.some((p) => same(p, o.value)));

/** `value` added to or taken from `list`. */
export const toggle = (list: string[], value: string) =>
  list.some((v) => same(v, value)) ? list.filter((v) => !same(v, value)) : [...list, value];

/** The people and agents in a row's who ("Maya, Claude Code"), each a value. */
export const whoValues = (who: string | null | undefined): string[] => parseList(who);

/**
 * Concepts' one type for the server (`api.dashboard.library`'s `type`):
 * Note or Decision when just one is picked; both, or neither, is all.
 */
export function conceptType(kinds: string[]): "Note" | "Decision" | undefined {
  const k = kinds.filter((x) => x === "note" || x === "decision");
  if (k.length !== 1) return undefined;
  return k[0] === "note" ? "Note" : "Decision";
}

/** Concepts' kinds from an address (`kind=`, or an old `type=`): only Notes and Decisions. */
export const conceptKinds = (params: Params) =>
  parseSelection(params).kind.filter((k) => k === "note" || k === "decision");
