/**
 * Folders at every depth (convex/folders.ts): their counts follow adds,
 * renames across folders, deletes and an emptied library; a rebuild counts
 * the same; a folder's own concepts page by `dir` in each order; folder
 * links follow links, see-also, renames and deletes and roll up; the map's
 * caps; what needs the person by folder; and the explorer's pure helpers.
 * Over a small in-memory stand-in for ctx.db.
 */

import { describe, expect, test } from "vitest";
import type { Id } from "../convex/_generated/dataModel";
import type { MutationCtx } from "../convex/_generated/server";
import { withDirs } from "../convex/dashboard";
import { dayOf, dayStart, daysOf, kindsOf, waitsOn } from "../convex/explorer";
import {
  ancestorsOf,
  childFolders,
  connectedOf,
  crumbsOf,
  deleteFolders,
  dirOf,
  edgeMoves,
  filesIn,
  folderEdges,
  folderFromIds,
  folderMoves,
  folderOf,
  linksAround,
  mapOf,
  moveFolderLinks,
  moveFolders,
  needsByFolder,
  pageSize,
  shownFrom,
  tallyFolders,
  writeFolders,
} from "../convex/folders";

/** Each index's fields, in order, as schema.ts declares them (the ones these tests read). */
const INDEXES: Record<string, string[]> = {
  by_workspace_path: ["workspaceId", "path"],
  by_workspace_parent_path: ["workspaceId", "parent", "path"],
  by_workspace_from_to: ["workspaceId", "from", "to"],
  by_workspace_to: ["workspaceId", "to"],
  by_workspace_dir_updated: ["workspaceId", "dir", "updatedAt"],
  by_workspace_dir_cid: ["workspaceId", "dir", "cid"],
};

type Doc = Record<string, unknown> & { _id: string; _creationTime: number };

const cmp = (a: unknown, b: unknown) =>
  a === b ? 0 : a === undefined ? -1 : b === undefined ? 1 : (a as number) < (b as number) ? -1 : 1;

/** Just enough of ctx.db: tables, indexed equality and ranges, order, take, paginate, writes. */
function fakeDb() {
  const tables = new Map<string, Map<string, Doc>>();
  let next = 0;
  const table = (t: string) => {
    const m = tables.get(t) ?? new Map<string, Doc>();
    tables.set(t, m);
    return m;
  };
  const query = (t: string) => {
    let fields: string[] = [];
    const conds: { k: string; op: string; v: unknown }[] = [];
    let desc = false;
    const list = () => {
      const out = [...table(t).values()].filter((r) =>
        conds.every(({ k, op, v }) => {
          const c = cmp(r[k], v);
          return op === "eq"
            ? c === 0
            : op === "gt"
              ? c > 0
              : op === "gte"
                ? c >= 0
                : op === "lt"
                  ? c < 0
                  : c <= 0;
        }),
      );
      out.sort((a, b) => {
        for (const f of fields) {
          const c = cmp(a[f], b[f]);
          if (c !== 0) return c;
        }
        return a._creationTime - b._creationTime;
      });
      return desc ? out.reverse() : out;
    };
    const q = {
      withIndex(name: string, f?: (b: unknown) => unknown) {
        fields = INDEXES[name] ?? [];
        const b: Record<string, (k: string, v: unknown) => unknown> = {};
        for (const op of ["eq", "gt", "gte", "lt", "lte"]) {
          b[op] = (k: string, v: unknown) => {
            conds.push({ k, op, v });
            return b;
          };
        }
        f?.(b);
        return q;
      },
      order(o: "asc" | "desc") {
        desc = o === "desc";
        return q;
      },
      unique: async () => list()[0] ?? null,
      first: async () => list()[0] ?? null,
      take: async (n: number) => list().slice(0, n),
      collect: async () => list(),
      paginate: async ({ cursor, numItems }: { cursor: string | null; numItems: number }) => {
        const from = cursor ? Number(cursor) : 0;
        const all = list();
        return {
          page: all.slice(from, from + numItems),
          isDone: from + numItems >= all.length,
          continueCursor: String(from + numItems),
        };
      },
      async *[Symbol.asyncIterator]() {
        yield* list();
      },
    };
    return q;
  };
  const find = (id: string) => {
    for (const m of tables.values()) if (m.has(id)) return m;
    return null;
  };
  const db = {
    query,
    get: async (id: string) => find(id)?.get(id) ?? null,
    insert: async (t: string, doc: Record<string, unknown>) => {
      const _id = `${t}:${next}`;
      table(t).set(_id, { ...doc, _id, _creationTime: next++ });
      return _id;
    },
    patch: async (id: string, patch: Record<string, unknown>) => {
      const m = find(id);
      const r = m?.get(id);
      if (m && r) m.set(id, { ...r, ...patch });
    },
    delete: async (id: string) => {
      find(id)?.delete(id);
    },
  };
  const ctx = { db } as unknown as MutationCtx;
  const rows = (t: string) => [...table(t).values()];
  return { ctx, rows };
}

const WS = "ws1" as Id<"workspaces">;

/** The folder rows as `path: [count, total]`. */
const counts = (rows: Doc[]) =>
  Object.fromEntries(
    rows
      .map((r) => [r.path as string, [r.count, r.total]] as const)
      .sort((a, b) => (a[0] < b[0] ? -1 : 1)),
  );

describe("paths", () => {
  test("a folder is an id's part before its last slash; the root is none", () => {
    expect(dirOf("deploys/runbooks/rollback")).toBe("deploys/runbooks");
    expect(dirOf("welcome")).toBe("");
    expect(ancestorsOf("a/b/c")).toEqual(["a", "a/b", "a/b/c"]);
    expect(ancestorsOf("")).toEqual([]);
    expect(crumbsOf("api/auth/keys")).toEqual([
      { path: "api", name: "api" },
      { path: "api/auth", name: "auth" },
      { path: "api/auth/keys", name: "keys" },
    ]);
    expect(pageSize(undefined)).toBe(50);
    expect(pageSize(500)).toBe(100);
    expect(pageSize(0)).toBe(1);
  });
});

describe("folder counts at every depth", () => {
  test("what a change does: every folder above it, in or out; the root and the thesaurus count nowhere", () => {
    expect(folderMoves(null, "a/b/c")).toEqual([
      { path: "a", count: 0, total: 1 },
      { path: "a/b", count: 1, total: 1 },
    ]);
    expect(folderMoves("a/b/c", "a/b/d")).toEqual([
      { path: "a", count: 0, total: 0 },
      { path: "a/b", count: 0, total: 0 },
    ]);
    expect(folderMoves("a/b/c", "a/x")).toEqual([
      { path: "a", count: 1, total: 0 },
      { path: "a/b", count: -1, total: -1 },
    ]);
    expect(folderMoves(null, "welcome")).toEqual([]);
    expect(folderMoves(null, "thesaurus")).toEqual([]);
  });

  test("adds, a rename across folders, deletes, and an emptied library", async () => {
    const { ctx, rows } = fakeDb();
    for (const id of [
      "api/auth/keys/rotation",
      "api/auth/sso",
      "api/errors",
      "billing/seats",
      "welcome",
    ]) {
      await moveFolders(ctx, WS, null, id, 10);
    }
    expect(counts(rows("folders"))).toEqual({
      api: [1, 3],
      "api/auth": [1, 2],
      "api/auth/keys": [1, 1],
      billing: [1, 1],
    });
    expect(rows("folders").find((r) => r.path === "api/auth/keys")?.parent).toBe("api/auth");
    // Renamed into another folder: out of every folder it left, into the new ones.
    await moveFolders(ctx, WS, "api/auth/keys/rotation", "billing/stripe/rotation", 20);
    expect(counts(rows("folders"))).toEqual({
      api: [1, 2],
      "api/auth": [1, 1],
      billing: [1, 2],
      "billing/stripe": [1, 1],
    });
    expect((await folderOf(ctx, WS, "billing"))?.updatedAt).toBe(20);
    expect((await folderOf(ctx, WS, "api"))?.updatedAt).toBe(20);
    // A change beneath a folder only moves its time.
    await moveFolders(ctx, WS, "api/errors", "api/errors", 30);
    expect((await folderOf(ctx, WS, "api"))?.updatedAt).toBe(30);
    expect((await folderOf(ctx, WS, "api/auth"))?.updatedAt).toBe(20);
    // Deleted: a folder with nothing beneath it goes.
    await moveFolders(ctx, WS, "api/auth/sso", null);
    expect(counts(rows("folders"))).toEqual({
      api: [1, 1],
      billing: [1, 2],
      "billing/stripe": [1, 1],
    });
    const kids = await childFolders(ctx, WS, "");
    expect(kids.folders.map((f) => f.path)).toEqual(["api", "billing"]);
    expect((await childFolders(ctx, WS, "billing")).folders.map((f) => f.path)).toEqual([
      "billing/stripe",
    ]);
    expect((await childFolders(ctx, WS, "", 1)).capped).toBe(true);
    // Emptied, with the folder links.
    await ctx.db.insert("folderLinks", { workspaceId: WS, from: "api", to: "billing", count: 1 });
    expect(await deleteFolders(ctx, WS, 100)).toBe(true);
    expect(rows("folders")).toEqual([]);
    expect(rows("folderLinks")).toEqual([]);
  });

  test("a rebuild counts what the writes kept, and makes drifted rows right", async () => {
    const { ctx, rows } = fakeDb();
    const docs = [
      { cid: "a/b/c", links: ["x/y"], updatedAt: 5, _creationTime: 1 },
      {
        cid: "a/b/d",
        links: [],
        frontmatter: { related: ["x/z"] },
        updatedAt: 7,
        _creationTime: 2,
      },
      { cid: "a/e", links: ["a/b/c"], updatedAt: 3, _creationTime: 3 },
      { cid: "x/y", links: [], updatedAt: 9, _creationTime: 4 },
      { cid: "solo", links: ["a/e"], updatedAt: 9, _creationTime: 5 },
      { cid: "thesaurus", links: [], updatedAt: 9, _creationTime: 6 },
    ];
    for (const d of docs) {
      await moveFolders(ctx, WS, null, d.cid, d.updatedAt);
      await moveFolderLinks(ctx, WS, null, d);
    }
    const kept = counts(rows("folders"));
    const keptLinks = rows("folderLinks").map(({ from, to, count }) => ({ from, to, count }));
    // A drifted row, a missing one, a stale one.
    const a = rows("folders").find((r) => r.path === "a") as Doc;
    await ctx.db.patch(a._id as Id<"folders">, { total: 99 });
    await ctx.db.delete(rows("folders").find((r) => r.path === "x")?._id as Id<"folders">);
    await ctx.db.insert("folders", {
      workspaceId: WS,
      path: "gone",
      parent: "",
      count: 1,
      total: 1,
      updatedAt: 1,
    });
    const tally = tallyFolders({ folders: [], links: [] }, docs);
    expect(await writeFolders(ctx, WS, tally)).toBe(3);
    expect(counts(rows("folders"))).toEqual(kept);
    expect(rows("folderLinks").map(({ from, to, count }) => ({ from, to, count }))).toEqual(
      keptLinks,
    );
    expect(await writeFolders(ctx, WS, tally)).toBe(0);
    expect(kept).toEqual({ a: [1, 3], "a/b": [2, 2], x: [1, 1] });
  });
});

describe("a folder's own concepts page by dir", () => {
  test("newest, oldest, or by id; a page at a time; the folder beneath is left out", async () => {
    const { ctx } = fakeDb();
    const add = (cid: string, updatedAt: number) =>
      ctx.db.insert("concepts", { workspaceId: WS, cid, dir: dirOf(cid), updatedAt } as never);
    await add("ops/b", 3);
    await add("ops/a", 1);
    await add("ops/c", 2);
    await add("ops/deep/x", 9);
    await add("other/z", 8);
    const ids = (r: { docs: { cid: string }[] }) => r.docs.map((d) => d.cid);
    expect(ids(await filesIn(ctx, WS, "ops"))).toEqual(["ops/b", "ops/c", "ops/a"]);
    expect(ids(await filesIn(ctx, WS, "ops", { order: "oldest" }))).toEqual([
      "ops/a",
      "ops/c",
      "ops/b",
    ]);
    expect(ids(await filesIn(ctx, WS, "ops", { order: "name" }))).toEqual([
      "ops/a",
      "ops/b",
      "ops/c",
    ]);
    const first = await filesIn(ctx, WS, "ops", { limit: 2 });
    expect(ids(first)).toEqual(["ops/b", "ops/c"]);
    expect(first.cursor).not.toBeNull();
    const second = await filesIn(ctx, WS, "ops", { limit: 2, cursor: first.cursor });
    expect(ids(second)).toEqual(["ops/a"]);
    expect(second.cursor).toBeNull();
  });

  test("a library not built yet reads a folder from the ids beneath it", () => {
    const docs = [
      { cid: "ops/a", updatedAt: 1, _creationTime: 0 },
      { cid: "ops/b", updatedAt: 4, _creationTime: 0 },
      { cid: "ops/deep/x", updatedAt: 9, _creationTime: 0 },
      { cid: "ops/deep/more/y", updatedAt: 2, _creationTime: 0 },
      { cid: "ops-v2/q", updatedAt: 2, _creationTime: 0 },
      { cid: "solo", updatedAt: 2, _creationTime: 0 },
      { cid: "thesaurus", updatedAt: 2, _creationTime: 0 },
    ];
    const ops = folderFromIds("ops", docs);
    expect(ops.files.map((d) => d.cid)).toEqual(["ops/b", "ops/a"]);
    expect(ops.folders).toEqual([{ path: "ops/deep", count: 1, total: 2, updatedAt: 9 }]);
    const root = folderFromIds("", docs, "name");
    expect(root.files.map((d) => d.cid)).toEqual(["solo"]);
    expect(root.folders.map((f) => [f.path, f.total])).toEqual([
      ["ops", 4],
      ["ops-v2", 1],
    ]);
  });
});

describe("folders as graph nodes", () => {
  test("a concept's folder pairs: each target once, links and see-also, never within a folder or at the root", () => {
    const edges = folderEdges({
      cid: "api/auth/keys",
      links: ["billing/seats", "billing/seats", "api/auth/sso", "api/errors", "welcome"],
      frontmatter: { related: ["billing/seats", "oncall/rotation"] },
    });
    expect(Object.fromEntries(edges)).toEqual({
      "api/auth\u0000billing": 1,
      "api/auth\u0000api": 1,
      "api/auth\u0000oncall": 1,
    });
    expect(folderEdges({ cid: "welcome", links: ["api/errors"] }).size).toBe(0);
  });

  test("a link, a see-also, a rename and a delete move the pairs", async () => {
    const { ctx, rows } = fakeDb();
    const pairs = () =>
      Object.fromEntries(rows("folderLinks").map((r) => [`${r.from}>${r.to}`, r.count]));
    const a0 = { cid: "deploys/runbooks/rollback", links: ["oncall/checklist"] };
    const b0 = { cid: "deploys/canary", links: ["oncall/checklist"] };
    await moveFolderLinks(ctx, WS, null, a0);
    await moveFolderLinks(ctx, WS, null, b0);
    expect(pairs()).toEqual({ "deploys/runbooks>oncall": 1, "deploys>oncall": 1 });
    // A see-also added.
    const a1 = { ...a0, frontmatter: { related: ["billing/dunning"] } };
    await moveFolderLinks(ctx, WS, a0, a1);
    expect(pairs()).toEqual({
      "deploys/runbooks>oncall": 1,
      "deploys/runbooks>billing": 1,
      "deploys>oncall": 1,
    });
    // Renamed into another folder: its pairs move with it.
    const a2 = { ...a1, cid: "oncall/runbooks/rollback" };
    await moveFolderLinks(ctx, WS, a1, a2);
    expect(pairs()).toEqual({
      "oncall/runbooks>oncall": 1,
      "oncall/runbooks>billing": 1,
      "deploys>oncall": 1,
    });
    // Deleted.
    await moveFolderLinks(ctx, WS, b0, null);
    expect(pairs()).toEqual({ "oncall/runbooks>oncall": 1, "oncall/runbooks>billing": 1 });
    expect(edgeMoves(a2, a2)).toEqual([]);
  });

  test("an open folder's connections roll up both ways to the folders beside its line", async () => {
    expect(shownFrom("api/auth", "api/keys/rotation")).toBe("api/keys");
    expect(shownFrom("api/auth", "billing/stripe")).toBe("billing");
    expect(shownFrom("api/auth", "api")).toBe("api");
    expect(shownFrom("", "billing/stripe")).toBe("billing");
    const rows = [
      { from: "api/auth", to: "billing/stripe", count: 2 },
      { from: "api/auth/keys", to: "deploys/runbooks", count: 1 },
      { from: "oncall/runbooks", to: "api/auth/keys", count: 3 },
      { from: "api/auth", to: "api/auth/keys", count: 5 },
      { from: "api/webhooks", to: "billing", count: 1 },
      { from: "billing", to: "api/auth", count: 1 },
    ];
    // The most connected, shown A to Z, each with its count.
    expect(connectedOf("api/auth", rows)).toEqual([
      { path: "billing", name: "billing", count: 3 },
      { path: "deploys", name: "deploys", count: 1 },
      { path: "oncall", name: "oncall", count: 3 },
    ]);
    expect(connectedOf("api", rows).map((c) => [c.path, c.count])).toEqual([
      ["billing", 4],
      ["deploys", 1],
      ["oncall", 3],
    ]);
    expect(connectedOf("api", rows, 2).map((c) => c.path)).toEqual(["billing", "oncall"]);
    expect(connectedOf("", rows)).toEqual([]);
    // Read from the index: the pairs with one end beneath it, both ways.
    const { ctx } = fakeDb();
    for (const r of [...rows, { from: "api-v2", to: "billing", count: 7 }]) {
      await ctx.db.insert("folderLinks", { workspaceId: WS, ...r });
    }
    const around = await linksAround(ctx, WS, "api/auth");
    expect(connectedOf("api/auth", around.rows)).toEqual(connectedOf("api/auth", rows));
    expect(around.capped).toBe(false);
    expect(connectedOf("api", (await linksAround(ctx, WS, "api")).rows)).toEqual(
      connectedOf("api", rows),
    );
  });

  test("the map: top folders, pairs rolled up and summed both ways, the most first, capped", () => {
    const m = mapOf(
      [
        { path: "api", total: 20 },
        { path: "billing", total: 10 },
        { path: "oncall", total: 5 },
      ],
      [
        { from: "api/auth", to: "billing/stripe", count: 2 },
        { from: "billing", to: "api", count: 3 },
        { from: "oncall/runbooks", to: "api/webhooks", count: 1 },
        { from: "api/auth", to: "api/keys", count: 9 },
        { from: "api", to: "gone", count: 4 },
      ],
    );
    expect(m.nodes.map((n) => n.path)).toEqual(["api", "billing", "oncall"]);
    expect(m.edges).toEqual([
      { from: "api", to: "billing", count: 5 },
      { from: "api", to: "oncall", count: 1 },
    ]);
    expect(m.capped).toBe(false);
    const many = Array.from({ length: 70 }, (_, i) => ({
      path: `f${String(i).padStart(2, "0")}`,
      total: 100 - i,
    }));
    const pairs = many.flatMap((a, i) =>
      many
        .slice(i + 1)
        .map((b, j) => ({ from: a.path, to: b.path, count: ((i * 7 + j) % 13) + 1 })),
    );
    const big = mapOf(many, pairs);
    expect(big.nodes).toHaveLength(60);
    expect(big.nodes[0]?.path).toBe("f00");
    expect(big.edges).toHaveLength(300);
    expect(big.capped).toBe(true);
    const shown = new Set(big.nodes.map((n) => n.path));
    expect(big.edges.every((e) => shown.has(e.from) && shown.has(e.to))).toBe(true);
    const sorted = big.edges.map((e) => e.count);
    expect(sorted).toEqual([...sorted].sort((a, b) => b - a));
  });
});

describe("what needs the person, by folder", () => {
  test("each item counts once in every folder above what it touches; tag pairs and an agent's items don't", () => {
    const n = needsByFolder([
      { kind: "edit", subject: "api/auth/keys/rotation", route: "person" },
      { kind: "merge", subject: "api/errors", route: "person" },
      {
        kind: "add",
        subject: "api/webhooks/retries",
        subjects: ["api/webhooks/retries", "billing/stripe/webhooks", "api/webhooks/events"],
        route: "person",
      },
      { kind: "stale", subject: "oncall/contacts", route: "agent" },
      { kind: "synonym", subject: "k8s", route: "person" },
      { kind: "shelve", subject: "writing-style", route: "person" },
    ]);
    expect(Object.fromEntries(n.folders)).toEqual({
      api: 3,
      "api/auth": 1,
      "api/auth/keys": 1,
      "api/webhooks": 1,
      billing: 1,
      "billing/stripe": 1,
    });
    expect(n.total).toBe(4);
    expect(n.concepts.has("billing/stripe/webhooks")).toBe(true);
    expect(n.concepts.has("oncall/contacts")).toBe(false);
  });

  test("what waits on each concept, for its row's Needs you cell: the first person's item, a change by its request", () => {
    const w = waitsOn([
      { id: "p1", kind: "shelve", group: "confirm", route: "person", subject: "writing-style" },
      { id: "p2", kind: "merge", group: "check_merge", route: "person", subject: "writing-style" },
      {
        id: "c1",
        kind: "add",
        group: "approve_change",
        route: "person",
        subject: "api/a",
        subjects: ["api/a", "api/b"],
        request: "r1",
      },
      { id: "p3", kind: "stale", group: "retire", route: "agent", subject: "oncall/contacts" },
      { id: "p4", kind: "synonym", group: "confirm", route: "person", subject: "k8s" },
    ]);
    expect(w.get("writing-style")).toEqual({ id: "p1", kind: "shelve", group: "confirm" });
    expect(w.get("api/b")).toEqual({
      id: "c1",
      kind: "add",
      group: "approve_change",
      request: "r1",
    });
    expect(w.has("oncall/contacts")).toBe(false);
    expect(w.has("k8s")).toBe(false);
  });
});

describe("the explorer's pure parts", () => {
  test("days where the person is", () => {
    const at = Date.UTC(2026, 10, 30, 3, 0);
    expect(dayOf(at)).toBe("2026-11-30");
    // Five hours west of UTC, 3am is still the day before.
    expect(dayOf(at, -300)).toBe("2026-11-29");
    expect(dayStart("2026-11-29", -300)).toBe(Date.UTC(2026, 10, 29, 5, 0));
    expect(() => dayStart("yesterday")).toThrow(/not a day/);
    expect(daysOf([{ at }, { at: at - 86_400_000 }, { at: at + 60_000 }])).toEqual([
      { day: "2026-11-30", count: 2 },
      { day: "2026-11-29", count: 1 },
    ]);
  });

  test("kinds of files with their names, A to Z", () => {
    expect(kindsOf({ md: 2, pdf: 5, transcript: 2 })).toEqual([
      { kind: "md", label: "Markdown", count: 2 },
      { kind: "pdf", label: "PDFs", count: 5 },
      { kind: "transcript", label: "Transcripts", count: 2 },
    ]);
  });

  test("Ask's concepts carry their folder", () => {
    const r = withDirs({
      question: "q",
      answer: {
        id: "api/rate-limits",
        title: "t",
        passage: "p",
        probability: 0.9,
        sure: "Libro is 90% sure",
        stale: false,
        verified: false,
      },
      maybe: [{ id: "welcome", title: "w", probability: 0.4 }],
      runners_up: [],
      results: [],
      gap: false,
      kind: "answer",
      understood: { intent: "content", probability: 0.9, line: "a question for the concepts" },
    });
    expect(r.answer?.dir).toBe("api");
    expect(r.maybe[0]?.dir).toBe("");
  });
});
