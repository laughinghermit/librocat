/**
 * The library's shelves as data (docs/okf.md, "Shelves"): one row a shelf
 * (`shelves` in schema.ts) with how many concepts it holds and when one last
 * changed, so the Library's shelf list and MCP `list`'s shelves summary read
 * O(shelves), never the concepts. A shelf is a concept id's part before its
 * first `/` (core library.ts shelfOf); "" is the one unshelved bucket. The
 * thesaurus is librocat's own record, on no shelf.
 *
 * Derived: every concept write, rename and delete moves the counts
 * (model.ts writeRow, rename, deleteConcept; deleteSome empties them), and
 * `rebuildShelves` counts one library again from its concepts.
 */

import { shelfOf, THESAURUS_ID } from "@librocat/core/library";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, type MutationCtx, type QueryCtx } from "./_generated/server";
import { moveFolders } from "./folders";

/** The most shelves one read returns (newest first), and the most it counts for `total`. */
export const SHELVES_MAX = 200;
export const SHELVES_COUNTED = 1_000;

/** One shelf's change: `delta` concepts (0: one of its concepts changed). */
export type ShelfMove = { shelf: string; delta: number };

/**
 * What a concept's change does to the shelves, from its id before (null:
 * new) and after (null: gone). Pure.
 */
export function shelfMoves(before: string | null, after: string | null): ShelfMove[] {
  const was = before !== null && before !== THESAURUS_ID ? shelfOf(before) : null;
  const is = after !== null && after !== THESAURUS_ID ? shelfOf(after) : null;
  if (was !== null && was === is) return [{ shelf: is, delta: 0 }];
  return [
    ...(was !== null ? [{ shelf: was, delta: -1 }] : []),
    ...(is !== null ? [{ shelf: is, delta: 1 }] : []),
  ];
}

const rowOf = (ctx: QueryCtx, ws: Id<"workspaces">, shelf: string) =>
  ctx.db
    .query("shelves")
    .withIndex("by_workspace_shelf", (q) => q.eq("workspaceId", ws).eq("shelf", shelf))
    .unique();

/**
 * Move the shelves for one concept's change (`shelfMoves`), at `at`: each
 * shelf it touched counts it in or out and changed then. A shelf left
 * with none goes. The folders at every depth move with them (folders.ts).
 */
export async function moveShelves(
  ctx: MutationCtx,
  ws: Id<"workspaces">,
  before: string | null,
  after: string | null,
  at = Date.now(),
) {
  for (const { shelf, delta } of shelfMoves(before, after)) {
    const row = await rowOf(ctx, ws, shelf);
    const count = (row?.count ?? 0) + delta;
    if (row && count > 0) {
      await ctx.db.patch(row._id, { count, updatedAt: Math.max(row.updatedAt, at) });
    } else if (row) await ctx.db.delete(row._id);
    else if (count > 0)
      await ctx.db.insert("shelves", { workspaceId: ws, shelf, count, updatedAt: at });
  }
  await moveFolders(ctx, ws, before, after, at);
}

/** A shelf as the Library and MCP `list` show it. */
export type Shelf = { shelf: string; count: number; updatedAt: number };

/**
 * The library's shelves, most recently changed first: at most SHELVES_MAX,
 * and how many there are (`total`, counted up to SHELVES_COUNTED;
 * `more` when there are more than that).
 */
export async function shelvesOf(ctx: QueryCtx, ws: Id<"workspaces">) {
  const rows = await ctx.db
    .query("shelves")
    .withIndex("by_workspace_updated", (q) => q.eq("workspaceId", ws))
    .order("desc")
    .take(SHELVES_COUNTED + 1);
  return {
    shelves: rows.slice(0, SHELVES_MAX).map(({ shelf, count, updatedAt }) => ({
      shelf,
      count,
      updatedAt,
    })),
    total: Math.min(rows.length, SHELVES_COUNTED),
    more: rows.length > SHELVES_COUNTED,
  };
}

/**
 * Add a page of concepts to a running count of shelves (a rebuild's):
 * each concept counts on its shelf, which changed when its newest changed.
 * The thesaurus counts nowhere. Pure.
 */
export function tallyShelves(
  tally: Shelf[],
  docs: Pick<Doc<"concepts">, "cid" | "updatedAt" | "_creationTime">[],
): Shelf[] {
  const by = new Map(tally.map((s) => [s.shelf, { ...s }]));
  for (const d of docs) {
    if (d.cid === THESAURUS_ID) continue;
    const shelf = shelfOf(d.cid);
    const at = d.updatedAt ?? d._creationTime;
    const s = by.get(shelf);
    if (s) {
      s.count += 1;
      s.updatedAt = Math.max(s.updatedAt, at);
    } else by.set(shelf, { shelf, count: 1, updatedAt: at });
  }
  return [...by.values()].sort((a, b) => (a.shelf < b.shelf ? -1 : a.shelf > b.shelf ? 1 : 0));
}

/** Make a library's shelf rows what `tally` says: changed ones patched, missing ones added, the rest gone. */
export async function writeShelves(ctx: MutationCtx, ws: Id<"workspaces">, tally: Shelf[]) {
  const want = new Map(tally.map((s) => [s.shelf, s]));
  let changed = 0;
  for await (const row of ctx.db
    .query("shelves")
    .withIndex("by_workspace_shelf", (q) => q.eq("workspaceId", ws))) {
    const s = want.get(row.shelf);
    want.delete(row.shelf);
    if (!s) {
      await ctx.db.delete(row._id);
      changed += 1;
    } else if (s.count !== row.count || s.updatedAt !== row.updatedAt) {
      await ctx.db.patch(row._id, { count: s.count, updatedAt: s.updatedAt });
      changed += 1;
    }
  }
  for (const s of want.values()) {
    await ctx.db.insert("shelves", { workspaceId: ws, ...s });
    changed += 1;
  }
  return changed;
}

/** Concepts one rebuild run reads: catalog rows only (no bodies), a few hundred KB. */
const REBUILD_PAGE = 500;

const shelfV = v.object({ shelf: v.string(), count: v.number(), updatedAt: v.number() });

/**
 * Count one library's shelves again from its concepts, REBUILD_PAGE a run
 * in id order, each run scheduling the next with the count so far; the
 * last writes the rows (`writeShelves`). Safe to run again. A concept
 * written while it runs may be counted a run late or early: run it again
 * when the library is quiet if the counts look off.
 *
 *   pnpm exec convex run shelves:rebuildShelves '{"workspaceId":"…"}'
 */
export const rebuildShelves = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    cursor: v.optional(v.union(v.string(), v.null())),
    tally: v.optional(v.array(shelfV)),
  },
  handler: async (ctx, { workspaceId, cursor, tally }) => {
    if (!(await ctx.db.get(workspaceId))) return { done: true, shelves: 0, changed: 0 };
    const page = await ctx.db
      .query("concepts")
      .withIndex("by_workspace_cid", (q) => q.eq("workspaceId", workspaceId))
      .paginate({ cursor: cursor ?? null, numItems: REBUILD_PAGE });
    const next = tallyShelves(tally ?? [], page.page);
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.shelves.rebuildShelves, {
        workspaceId,
        cursor: page.continueCursor,
        tally: next,
      });
      return { done: false, shelves: next.length, changed: 0 };
    }
    const changed = await writeShelves(ctx, workspaceId, next);
    return { done: true, shelves: next.length, changed };
  },
});

/** Delete a slice of a library's shelf rows (model.ts deleteSome): true when none are left. */
export async function deleteShelves(ctx: MutationCtx, ws: Id<"workspaces">, budget: number) {
  const rows = await ctx.db
    .query("shelves")
    .withIndex("by_workspace_shelf", (q) => q.eq("workspaceId", ws))
    .take(budget);
  for (const r of rows) await ctx.db.delete(r._id);
  return rows.length < budget;
}
