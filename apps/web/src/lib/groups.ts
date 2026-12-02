/**
 * How a Library tab groups its rows (docs/design.md, "Each tab groups by
 * what fits it"): Concepts by shelf, Needs you by what the person is asked
 * to do, Files by kind, History by day. One rule says when: a list short
 * enough to read at once stays a list, so a short one costs no click. Pure.
 */

import { DEFAULT_ROWS } from "./fit";

/** The rows a list shows before it needs groups: a page, as the server renders it. */
export const GROUP_MIN = DEFAULT_ROWS;

/** Whether a list shows its groups first: more than one of them, over more rows than a page. */
export const needsGroups = (groups: number, rows: number) => groups > 1 && rows > GROUP_MIN;

export type Grouped<T> = {
  key: string;
  rows: T[];
  /** When one of its rows last changed (none: its rows carry no moment). */
  at: number | undefined;
};

/** Rows under their group, groups in the order `order` names them, else as first met. */
export function groupRows<T>(
  rows: T[],
  keyOf: (row: T) => string,
  at: (row: T) => number | undefined = () => undefined,
  order: readonly string[] = [],
): Grouped<T>[] {
  const out = new Map<string, Grouped<T>>();
  for (const row of rows) {
    const key = keyOf(row);
    const when = at(row);
    const g = out.get(key);
    if (!g) out.set(key, { key, rows: [row], at: when });
    else {
      g.rows.push(row);
      if (when !== undefined && (g.at === undefined || when > g.at)) g.at = when;
    }
  }
  const rank = (key: string) => {
    const i = order.indexOf(key);
    return i === -1 ? order.length : i;
  };
  return [...out.values()].sort((a, b) => rank(a.key) - rank(b.key));
}

/** "1 file", "12 files". */
export const counted = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** The address with a group opened (`?group=`), or closed; its lists start on their first page. */
export function withGroup(href: string, group: string | null): string {
  const url = new URL(href, "http://x");
  for (const k of ["group", "gpage", "page", "fpage", "rpage", "hpage"]) url.searchParams.delete(k);
  if (group !== null) url.searchParams.set("group", group);
  return `${url.pathname}${url.search}`;
}

/** How long ago, short: "just now", "5m ago", "2h ago", "3d ago". */
export function ago(at: number, now = Date.now()): string {
  const min = Math.floor(Math.max(0, now - at) / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

/** Files' groups: a kind of source (convex/sources.ts KINDS), as its row names it. */
const FILE_KINDS: Record<string, string> = {
  md: "Markdown",
  txt: "Text",
  html: "Web pages",
  pdf: "PDFs",
  docx: "Word documents",
  document: "Documents",
  sheet: "Spreadsheets",
  slides: "Slides",
  transcript: "Transcripts",
  image: "Pictures",
  file: "Files",
  other: "Other",
};

/** A kind of file as a group's name: "PDFs", "Pictures"; one the list doesn't know, as it is. */
export const fileKindWords = (kind: string) => FILE_KINDS[kind] ?? kind;
