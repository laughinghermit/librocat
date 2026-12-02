import { CONCEPTS, FILES, HISTORY, NEEDS, type TreeChildren } from "./explorer";

/**
 * What the search field's dialog offers (components/header-search.tsx),
 * worked out from what's typed and from the tree the page already holds:
 * nothing here calls anything, so typing costs no request. Pure.
 */

/** How a question starts, when it doesn't end in "?". */
const ASKS = new Set([
  "what",
  "where",
  "who",
  "which",
  "how",
  "why",
  "when",
  "is",
  "are",
  "do",
  "does",
  "can",
  "should",
]);

/** Whether `text` reads as a question: it ends in "?", or starts with a question's word. */
export function isQuestion(text: string): boolean {
  const t = text.trim().toLowerCase();
  if (!t) return false;
  if (t.endsWith("?")) return true;
  const first = /^[a-z']+/.exec(t)?.[0] ?? "";
  // "whats", "where's", "who's": the word before the apostrophe or the s.
  return ASKS.has(first) || ASKS.has(first.replace(/'?s$/, ""));
}

/**
 * The two things typed words can do, the one Enter runs first: a question
 * asks Libro (one credit), anything else searches by word (free). The
 * first row is the highlighted one, so the dialog shows which it will be.
 */
export function entryOrder(text: string): ["ask", "search"] | ["search", "ask"] {
  return isQuestion(text) ? ["ask", "search"] : ["search", "ask"];
}

/** A question ready to ask from the empty dialog; `fill`: it only starts the sentence, for the person to finish. */
export type Ready = { text: string; fill?: string };

export const READY: Ready[] = [
  { text: "What needs me?" },
  { text: "What changed this week?" },
  { text: "Who wrote the most this month?" },
  { text: "Where is…", fill: "Where is " },
];

/** A place the dialog goes to: its name, where it is said to be, and its address. */
export type Place = { key: string; name: string; within?: string; href: string };

/** The explorer's roots and Settings: what the empty dialog lists under "Go to". */
export const ROOTS: Place[] = [
  { key: "needs", name: "Needs you", href: NEEDS },
  { key: "concepts", name: "Concepts", href: CONCEPTS },
  { key: "files", name: "Files", href: FILES },
  { key: "history", name: "History", href: HISTORY },
  { key: "settings", name: "Settings", href: "/dashboard/settings" },
];

/** The most places a typed word lists. */
export const PLACES_MAX = 6;

const ROOT_NAME: Record<string, string> = {
  needs: "Needs you",
  concepts: "Concepts",
  files: "Files",
  history: "History",
};

/**
 * The roots and folders whose names hold what's typed, from the tree the
 * client already has (`known`: each folder's children by its value): the
 * roots first, then folders, those that start with it before those that
 * only hold it; at most PLACES_MAX. A question's words match nothing
 * useful, so the whole text is matched, never its words.
 */
export function placesFor(text: string, known: Record<string, TreeChildren>): Place[] {
  const t = text.trim().toLowerCase();
  if (!t) return ROOTS;
  const found = ROOTS.filter((r) => r.name.toLowerCase().includes(t));
  const seen = new Set<string>();
  const folders: Place[] = [];
  for (const kids of Object.values(known)) {
    for (const n of kids.nodes) {
      if (n.kind !== "folder" || seen.has(n.value)) continue;
      seen.add(n.value);
      if (!n.name.toLowerCase().includes(t)) continue;
      const parts = n.value.split("/");
      const within = [ROOT_NAME[parts[0] ?? ""] ?? parts[0], ...parts.slice(1, -1)].join(" / ");
      folders.push({ key: n.value, name: n.name, within, href: n.href });
    }
  }
  const starts = (p: Place) => (p.name.toLowerCase().startsWith(t) ? 0 : 1);
  folders.sort((a, b) => starts(a) - starts(b) || a.name.localeCompare(b.name));
  return [...found, ...folders].slice(0, PLACES_MAX);
}
