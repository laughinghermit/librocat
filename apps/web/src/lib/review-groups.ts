/**
 * Needs you's two ways of sorting what waits, plain data for the server
 * rows and the client filter alike.
 *
 * - What the person is asked to do (convex/routing.ts `group`): the tab's
 *   groups, each a heading over its rows, or a row that opens once the list
 *   is long (lib/groups.ts).
 * - What an item is about (the Filter's Kind): agents' changes, what the
 *   library is missing, what may be out of date, what's said twice, and how
 *   concepts are filed (see-also links, shelves).
 */

/** What the person is asked to do, in the order the tab shows it. */
export const ASKS = ["approve_change", "check_merge", "confirm", "retire"] as const;
export type Ask = (typeof ASKS)[number];

export const ASK_WORDS: Record<Ask, string> = {
  approve_change: "Approve changes",
  check_merge: "Check merges",
  confirm: "Confirm",
  retire: "Retire",
};

/** A group named in the address (`?group=confirm`); else none. Pure. */
export const askOf = (value: string | null | undefined): Ask | undefined =>
  ASKS.find((a) => a === value);

export const GROUPS = ["Changes", "Missing", "Outdated", "Duplicates", "Filing"] as const;
export type Group = (typeof GROUPS)[number];

/** A kind named in the address (`?kind=missing`), in any case; else none. Pure. */
export function kindOf(value: string | null | undefined): Group | undefined {
  const named = value?.trim().toLowerCase();
  return GROUPS.find((g) => g.toLowerCase() === named);
}

/** An item as the bulk approval reads it. */
type Sure = { id: string; kind: string; sure: boolean; route: string };

/** The kinds a person approves together once Libro is sure, each with its plural. */
export const SURE_NOUNS: Record<string, string> = {
  date: "review dates",
  synonym: "tag pairs",
  related: "see-also links",
  shelve: "shelf moves",
  merge: "merges",
  supersede: "replacements",
};

/** Kinds whose approval moves or rewrites concepts: at most this many at once (convex/libro.ts SURE_HEAVY_MAX). */
const HEAVY = new Set(["shelve", "merge", "supersede"]);
export const HEAVY_MAX = 20;

/**
 * What "Approve all" offers: for each kind Libro is sure of two or more
 * items waiting for the person, their ids (convex/libro.ts approveAll with
 * `sure` takes one kind at a time, and never a change request, a retiring,
 * or a concept past its date). One item has its own button. Pure.
 */
export function sureGroups(items: Sure[]): { kind: string; noun: string; ids: string[] }[] {
  const out: { kind: string; noun: string; ids: string[] }[] = [];
  for (const [kind, noun] of Object.entries(SURE_NOUNS)) {
    const ids = items
      .filter((p) => p.kind === kind && p.sure && p.route === "person")
      .map((p) => p.id)
      .slice(0, HEAVY.has(kind) ? HEAVY_MAX : undefined);
    if (ids.length > 1) out.push({ kind, noun, ids });
  }
  return out;
}

/** An item's agent, as routing says it (convex/libro.ts openShelf). */
type Worked = {
  taken?: { client: string | null; at: number } | null;
  done_by?: { client: string | null; at: number } | null;
};

/** How long an agent's claim holds (convex/routing.ts TAKE_MS). */
const TAKE_MS = 60 * 60_000;

/**
 * Which agent is on an item, or did its part: "Claude Code is on it" while
 * its claim holds, else "Claude Code prepared this"; `at`, when. Pure.
 */
export function workedBy(item: Worked, now = Date.now()): { text: string; at?: number } | null {
  const t = item.taken;
  if (t && now - t.at < TAKE_MS) return { text: `${t.client ?? "An agent"} is on it` };
  const d = item.done_by;
  if (d) return { text: `${d.client ?? "An agent"} prepared this`, at: d.at };
  return null;
}

/**
 * The one line for what waits for an agent, in two parts (a phone shows the
 * first): "4 waiting for your agent" and "it picks them up next time it
 * works"; with none connected, it says so. Pure.
 */
export function agentLine(n: number, connected: boolean): { line: string; detail: string } {
  const count = n.toLocaleString("en-US");
  if (!connected) return { line: `${count} waiting for an agent`, detail: "none is connected yet" };
  return {
    line: `${count} waiting for your agent`,
    detail: `it picks ${n === 1 ? "it" : "them"} up next time it works`,
  };
}
