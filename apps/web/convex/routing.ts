/**
 * Who works each item on Libro's review shelf (Needs you), pure:
 *
 * - `agent`: it needs writing or checking first, which a connected agent
 *   does without being asked when its task allows (MCP `review_shelf` with
 *   `route: "agent"`): a question no concept answered, a file no concept
 *   cites, a pair Libro thinks says the same thing but isn't sure the newer
 *   says everything (a merge to draft), a concept past its review date (to
 *   verify or fix). What the agent produces is a proposal or a write, as
 *   its role and the library's Approve changes already allow.
 * - `person`: it is ready to decide. Libro and agents prepare; a person
 *   approves. Nothing on the shelf changes the library on its own.
 *
 * `group` is what the person is asked to do, for the dashboard's groups:
 * approve an agent's write (`approve_change`), check a merge draft
 * (`check_merge`), retire a concept (`retire`), or confirm what Libro found
 * (`confirm`).
 */

export type Route = "agent" | "person";
export type Group = "approve_change" | "check_merge" | "confirm" | "retire";

/** The kinds a caller sees only when it asks for them (`kinds: "all"`): tabs from before they existed don't. */
export const NEW_KINDS = ["related", "shelve"] as const;
export const isNewKind = (kind: string): boolean => (NEW_KINDS as readonly string[]).includes(kind);

/** What routing reads of an item. */
export type Routed = { kind: string; by?: string | null; sure?: boolean | null };

/** Who works an item: an agent first, or the person. Pure. */
export function routeOf(item: Routed): Route {
  if (item.kind === "stale") return "agent";
  // Libro's pair that may need a merge: an agent reads both and drafts one,
  // or proposes the supersede itself. Libro sure, or an agent's own: ready.
  if (item.kind === "supersede") return item.by === "libro" && !item.sure ? "agent" : "person";
  return "person";
}

/** What the person is asked to do with an item. Pure. */
export function groupOf(item: Routed): Group {
  if (item.kind === "add" || item.kind === "edit" || item.kind === "delete") {
    return "approve_change";
  }
  if (item.kind === "merge") return "check_merge";
  if (item.kind === "deprecate" || item.kind === "supersede") return "retire";
  return "confirm";
}

/** Who did an item's agent part, and when: null when no agent has. Pure. */
export function doneBy(item: { doneClient?: string; doneAt?: number }) {
  return item.doneAt !== undefined ? { client: item.doneClient ?? null, at: item.doneAt } : null;
}

/** How long an agent's claim on an item (`take`) holds. */
export const TAKE_MS = 60 * 60_000;

/** Whether an item is taken by another agent than `client` right now. Pure. */
export function takenByOther(
  item: { takenClient?: string; takenBy?: string; takenAt?: number },
  who: { userId?: string; client?: string },
  now = Date.now(),
): boolean {
  if (item.takenAt === undefined || now - item.takenAt >= TAKE_MS) return false;
  return (
    item.takenClient !== who.client || (item.takenBy !== undefined && item.takenBy !== who.userId)
  );
}
