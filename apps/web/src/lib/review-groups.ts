/**
 * Needs you's bulk approval and who worked an item, plain data for the
 * server's rows (convex/routing.ts groups what waits; lib/explorer.ts
 * names the groups).
 */

/** The kinds whose rows say "Libro is sure" when it is, each with its plural. */
export const SURE_NOUNS: Record<string, string> = {
  date: "review dates",
  synonym: "tag pairs",
  related: "see-also links",
  shelve: "shelf moves",
  merge: "merges",
  supersede: "replacements",
};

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
