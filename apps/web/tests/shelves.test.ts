/**
 * The shelves table (convex/shelves.ts): its counts follow every create,
 * rename, delete and import, a rebuild makes drifted rows right, and the
 * Date filter's range (convex/model.ts inRange). Over a small in-memory
 * stand-in for the shelves rows.
 */

import { shelfOf, THESAURUS_ID } from "@librocat/core/library";
import { describe, expect, test } from "vitest";
import type { Id } from "../convex/_generated/dataModel";
import type { MutationCtx } from "../convex/_generated/server";
import { inRange } from "../convex/model";
import { moveShelves, shelfMoves, shelvesOf, tallyShelves, writeShelves } from "../convex/shelves";

type Row = { _id: string; workspaceId: string; shelf: string; count: number; updatedAt: number };

/**
 * Just enough of ctx.db for the shelves rows: equality lookups, order by
 * updatedAt. The folders moveShelves also moves (folders.test.ts) are left
 * out: their table reads empty here, and writes to it go nowhere.
 */
function fakeCtx() {
  const rows = new Map<string, Row>();
  let next = 0;
  const query = (table: string) => {
    const eqs: [string, unknown][] = [];
    let index = "";
    let desc = false;
    const list = () => {
      if (table !== "shelves") return [];
      const out = [...rows.values()].filter((r) =>
        eqs.every(([k, v]) => (r as Record<string, unknown>)[k] === v),
      );
      if (index === "by_workspace_updated") out.sort((a, b) => a.updatedAt - b.updatedAt);
      else out.sort((a, b) => (a.shelf < b.shelf ? -1 : 1));
      return desc ? out.reverse() : out;
    };
    const q = {
      withIndex(name: string, f: (b: unknown) => unknown) {
        index = name;
        const b = {
          eq(k: string, v: unknown) {
            eqs.push([k, v]);
            return b;
          },
        };
        f(b);
        return q;
      },
      order(o: "asc" | "desc") {
        desc = o === "desc";
        return q;
      },
      unique: async () => list()[0] ?? null,
      take: async (n: number) => list().slice(0, n),
      async *[Symbol.asyncIterator]() {
        yield* list();
      },
    };
    return q;
  };
  const db = {
    query,
    insert: async (table: string, doc: Omit<Row, "_id">) => {
      const _id = `r${next++}`;
      if (table === "shelves") rows.set(_id, { _id, ...doc });
      return _id;
    },
    patch: async (id: string, patch: Partial<Row>) => {
      const r = rows.get(id);
      if (r) rows.set(id, { ...r, ...patch });
    },
    delete: async (id: string) => {
      rows.delete(id);
    },
  };
  const ctx = { db } as unknown as MutationCtx;
  const counts = () =>
    Object.fromEntries([...rows.values()].map((r) => [r.shelf, r.count] as const));
  return { ctx, rows, counts };
}

const WS = "ws1" as Id<"workspaces">;

describe("a shelf is the part of an id before its first slash", () => {
  test("nested ids sit on their first part; ids with no slash share the unshelved bucket", () => {
    expect(shelfOf("deploys/blue-green")).toBe("deploys");
    expect(shelfOf("a/b/c")).toBe("a");
    expect(shelfOf("readme")).toBe("");
  });

  test("what a change does to the shelves", () => {
    expect(shelfMoves(null, "ops/a")).toEqual([{ shelf: "ops", delta: 1 }]);
    expect(shelfMoves("ops/a", "ops/b")).toEqual([{ shelf: "ops", delta: 0 }]);
    expect(shelfMoves("ops/a", "billing/a")).toEqual([
      { shelf: "ops", delta: -1 },
      { shelf: "billing", delta: 1 },
    ]);
    expect(shelfMoves("ops/a", null)).toEqual([{ shelf: "ops", delta: -1 }]);
    // The thesaurus is on no shelf.
    expect(shelfMoves(null, THESAURUS_ID)).toEqual([]);
  });
});

describe("the counters", () => {
  test("create counts a concept on its shelf, at the time it changed", async () => {
    const { ctx, rows, counts } = fakeCtx();
    await moveShelves(ctx, WS, null, "ops/a", 100);
    await moveShelves(ctx, WS, null, "ops/b", 200);
    await moveShelves(ctx, WS, null, "notes", 150);
    await moveShelves(ctx, WS, null, THESAURUS_ID, 300);
    expect(counts()).toEqual({ ops: 2, "": 1 });
    expect([...rows.values()].find((r) => r.shelf === "ops")?.updatedAt).toBe(200);
  });

  test("an update on the same shelf changes only when it changed", async () => {
    const { ctx, rows, counts } = fakeCtx();
    await moveShelves(ctx, WS, null, "ops/a", 100);
    await moveShelves(ctx, WS, "ops/a", "ops/a", 500);
    expect(counts()).toEqual({ ops: 1 });
    expect([...rows.values()][0]?.updatedAt).toBe(500);
  });

  test("a rename across shelves moves the count; the emptied shelf goes", async () => {
    const { ctx, counts } = fakeCtx();
    await moveShelves(ctx, WS, null, "ops/a", 100);
    await moveShelves(ctx, WS, null, "billing/x", 100);
    await moveShelves(ctx, WS, "ops/a", "billing/a", 200);
    expect(counts()).toEqual({ billing: 2 });
  });

  test("a delete takes it off its shelf", async () => {
    const { ctx, counts } = fakeCtx();
    await moveShelves(ctx, WS, null, "ops/a", 100);
    await moveShelves(ctx, WS, null, "ops/b", 100);
    await moveShelves(ctx, WS, "ops/a", null, 200);
    expect(counts()).toEqual({ ops: 1 });
    await moveShelves(ctx, WS, "ops/b", null, 300);
    expect(counts()).toEqual({});
  });

  test("an import counts each concept it writes, as many creates", async () => {
    const { ctx, counts } = fakeCtx();
    const ids = ["deploys/a", "deploys/b", "deploys/c/d", "ops/x", "faq"];
    for (const [i, id] of ids.entries()) await moveShelves(ctx, WS, null, id, i);
    expect(counts()).toEqual({ deploys: 3, ops: 1, "": 1 });
  });

  test("the list reads newest first, with the total", async () => {
    const { ctx } = fakeCtx();
    await moveShelves(ctx, WS, null, "old/a", 100);
    await moveShelves(ctx, WS, null, "new/a", 300);
    await moveShelves(ctx, WS, null, "mid/a", 200);
    const got = await shelvesOf(ctx, WS);
    expect(got.shelves.map((s) => s.shelf)).toEqual(["new", "mid", "old"]);
    expect(got).toMatchObject({ total: 3, more: false });
  });
});

describe("a rebuild counts the concepts again", () => {
  const docs = [
    { cid: "ops/a", updatedAt: 100, _creationTime: 1 },
    { cid: "ops/b", updatedAt: 400, _creationTime: 2 },
    { cid: "billing/x/y", updatedAt: 200, _creationTime: 3 },
    { cid: "faq", updatedAt: undefined, _creationTime: 50 },
    { cid: THESAURUS_ID, updatedAt: 999, _creationTime: 4 },
  ];

  test("page by page, to the same counts in one", () => {
    const whole = tallyShelves([], docs);
    const paged = tallyShelves(tallyShelves([], docs.slice(0, 2)), docs.slice(2));
    expect(paged).toEqual(whole);
    expect(whole).toEqual([
      { shelf: "", count: 1, updatedAt: 50 },
      { shelf: "billing", count: 1, updatedAt: 200 },
      { shelf: "ops", count: 2, updatedAt: 400 },
    ]);
  });

  test("drifted rows are made right, missing ones added, stale ones removed; again changes nothing", async () => {
    const { ctx, counts } = fakeCtx();
    await moveShelves(ctx, WS, null, "ops/a", 100);
    await moveShelves(ctx, WS, null, "ops/zzz", 100); // a count that drifted
    await moveShelves(ctx, WS, null, "gone/a", 100); // a shelf no concept is on
    const tally = tallyShelves([], docs);
    expect(await writeShelves(ctx, WS, tally)).toBe(4);
    expect(counts()).toEqual({ ops: 2, billing: 1, "": 1 });
    expect(await writeShelves(ctx, WS, tally)).toBe(0);
  });
});

describe("the Date filter's range", () => {
  test("since is included, until is not; either may be left out", () => {
    expect(inRange(100, { since: 100, until: 200 })).toBe(true);
    expect(inRange(199, { since: 100, until: 200 })).toBe(true);
    expect(inRange(200, { since: 100, until: 200 })).toBe(false);
    expect(inRange(99, { since: 100 })).toBe(false);
    expect(inRange(5, { until: 10 })).toBe(true);
    expect(inRange(5, {})).toBe(true);
  });
});
