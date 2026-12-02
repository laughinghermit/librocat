/**
 * Needs you's bulk approval and who worked an item, plain data for the
 * server's rows (convex/routing.ts groups what waits; lib/explorer.ts
 * names the groups).
 */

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
