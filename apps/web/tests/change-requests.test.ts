/**
 * Change requests end to end over a small in-memory stand-in for Convex's
 * ctx (convex/changes.ts): related writes grouped into one request, one open
 * change per person, agent and concept, sending back and writing again, out
 * of date instead of a throw, who may decide and withdraw, the request on
 * each revision, revert, and one notice an hour. The library's writes are
 * stand-ins (a revision each); what's tested is the request's rules.
 */

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { Doc, Id } from "../convex/_generated/dataModel";
import type { MutationCtx } from "../convex/_generated/server";

type Row = Record<string, unknown> & { _id: string; _creationTime: number };

const tables: Record<string, Row[]> = {};
let next = 0;
let clock = 1_000_000;
const rows = (t: string) => {
  tables[t] ??= [];
  return tables[t] as Row[];
};
const find = (id: string) =>
  Object.values(tables)
    .flat()
    .find((r) => r._id === id);

/** A concept's write, as the library would make it: the row changes and a revision is kept. */
function write(cid: string, fields: Record<string, unknown>, by: Record<string, unknown>) {
  let c = rows("concepts").find((r) => r.cid === cid);
  if (!c) {
    c = { _id: `concepts:${next++}`, _creationTime: clock++, cid, type: "Note", frontmatter: {} };
    rows("concepts").push(c);
  }
  const fm = { ...(c.frontmatter as Record<string, unknown>), ...fields };
  Object.assign(c, { frontmatter: fm, title: fm.title, updatedAt: clock++ });
  const seq = rows("revisions").filter((r) => r.conceptId === c._id).length + 1;
  rows("revisions").push({
    _id: `revisions:${next++}`,
    _creationTime: clock++,
    conceptId: c._id,
    cid,
    seq,
    kind: seq === 1 ? "create" : "update",
    frontmatter: fm,
    body: (fields.body as string) ?? "",
    ...by,
  });
}

vi.mock("../convex/model", async (orig) => {
  const real = await orig<typeof import("../convex/model")>();
  const byCid = (cid: string) => rows("concepts").find((r) => r.cid === cid) ?? null;
  const writer = (w: unknown) =>
    typeof w === "string" ? { by: w } : (w as Record<string, unknown>);
  return {
    ...real,
    getByCid: async (_c: unknown, _ws: unknown, cid: string) => byCid(cid),
    tombstoneRow: async () => null,
    roomOf: async () => ({ concepts: 10_000 }),
    prepareWrite: async () => ({}),
    updateArgs: async () => ({}),
    thesaurusOf: async () => ({}),
    wordNeighbors: async () => [],
    notFound: async (_c: unknown, _ws: unknown, cid: string) =>
      new Error(`concept not found: ${cid}`),
    bodyOf: async () => null,
    latestSeq: async (_c: unknown, _ws: unknown, cid: string) => {
      const c = byCid(cid);
      if (!c) return null;
      return Math.max(
        0,
        ...rows("revisions")
          .filter((r) => r.conceptId === c._id)
          .map((r) => r.seq as number),
      );
    },
    ingest: async (_c: unknown, _ws: unknown, args: Record<string, unknown>, by: unknown) => {
      const { id, ...fields } = args;
      write(id as string, fields, writer(by));
      return { id };
    },
    update: async (
      _c: unknown,
      _ws: unknown,
      cid: string,
      patch: Record<string, unknown>,
      by: unknown,
    ) => {
      write(cid, patch, writer(by));
      return { id: cid };
    },
    rename: async (_c: unknown, _ws: unknown, from: string, to: string, by: unknown) => {
      const c = byCid(from);
      if (c) c.cid = to;
      write(to, {}, writer(by));
      return { id: to };
    },
    deleteConcept: async (_c: unknown, _ws: unknown, cid: string) => {
      tables.concepts = rows("concepts").filter((r) => r.cid !== cid);
      return { deleted: cid };
    },
  };
});

const {
  BATCH_FULL,
  BATCH_MAX,
  decideChanges,
  DECIDE_ON_DASHBOARD,
  NOT_YOURS,
  OWN_EDITOR,
  requestChange,
  requestsOf,
  revertIn,
  revertPlan,
  scheduleNotice,
  SEND_BACK_NOTE,
  targetOf,
} = await import("../convex/changes");

const scheduled: { at: number; args: unknown }[] = [];

function makeCtx() {
  const query = (table: string) => {
    const eqs: [string, unknown][] = [];
    type Eq = { eq(field: string, value: unknown): Eq; gte(f: string, v: unknown): Eq };
    const q: Eq = {
      eq(field, value) {
        eqs.push([field, value]);
        return q;
      },
      gte() {
        return q;
      },
    };
    let desc = false;
    const hits = () => {
      const out = rows(table).filter((r) => eqs.every(([f, v]) => r[f] === v));
      const key = (r: Row) => (typeof r.seq === "number" ? r.seq : r._creationTime);
      out.sort((a, b) => key(a) - key(b));
      return desc ? out.reverse() : out;
    };
    const chain = {
      order(dir: "asc" | "desc") {
        desc = dir === "desc";
        return chain;
      },
      collect: async () => hits(),
      take: async (n: number) => hits().slice(0, n),
      first: async () => hits()[0] ?? null,
      unique: async () => hits()[0] ?? null,
    };
    return {
      withIndex(_name: string, by?: (q: Eq) => unknown) {
        by?.(q);
        return chain;
      },
    };
  };
  return {
    db: {
      query,
      get: async (id: string) => find(id) ?? null,
      normalizeId: (table: string, id: string) => (id.startsWith(`${table}:`) ? id : null),
      patch: async (id: string, fields: Record<string, unknown>) => {
        const r = find(id) as Row;
        for (const [k, v] of Object.entries(fields)) {
          if (v === undefined) delete r[k];
          else r[k] = v;
        }
      },
      replace: async (id: string, doc: Record<string, unknown>) => {
        const r = find(id) as Row;
        for (const k of Object.keys(r)) if (k !== "_id" && k !== "_creationTime") delete r[k];
        Object.assign(r, doc);
      },
      insert: async (table: string, doc: Record<string, unknown>) => {
        const _id = `${table}:${next++}`;
        rows(table).push({ _id, _creationTime: clock++, ...doc });
        return _id;
      },
      delete: async (id: string) => {
        for (const t of Object.keys(tables)) tables[t] = rows(t).filter((r) => r._id !== id);
      },
    },
    scheduler: {
      runAt: async (at: number, _fn: unknown, args: unknown) => {
        scheduled.push({ at, args });
      },
      runAfter: async (ms: number, _fn: unknown, args: unknown) => {
        scheduled.push({ at: Date.now() + ms, args });
      },
    },
  } as unknown as MutationCtx;
}

let ctx: MutationCtx;
let ws: Doc<"workspaces">;
const claude = { by: "agent", userId: "maya", client: "Claude Code" };
const cursor = { by: "agent", userId: "maya", client: "Cursor" };
const admin = { userId: "ada", viaAgent: false };

beforeEach(() => {
  for (const k of Object.keys(tables)) delete tables[k];
  scheduled.length = 0;
  ctx = makeCtx();
  rows("workspaces").push({
    _id: "workspaces:1",
    _creationTime: 0,
    name: "Acme",
    ownerId: "ada",
    plan: "team",
    conceptCount: 2,
    approvals: true,
  });
  rows("members").push(
    {
      _id: "members:1",
      _creationTime: 0,
      workspaceId: "workspaces:1",
      userId: "ada",
      role: "admin",
    },
    {
      _id: "members:2",
      _creationTime: 0,
      workspaceId: "workspaces:1",
      userId: "maya",
      role: "member",
    },
    {
      _id: "members:3",
      _creationTime: 0,
      workspaceId: "workspaces:1",
      userId: "bo",
      role: "member",
    },
  );
  ws = find("workspaces:1") as unknown as Doc<"workspaces">;
  write("ops/cache", { title: "Cache" }, { by: "human", userId: "ada" });
  write("ops/deploys", { title: "Deploys" }, { by: "human", userId: "ada" });
});

const edit = (id: string, title: string) => ({ kind: "edit" as const, id, change: { title } });
const add = (id: string) => ({ kind: "add" as const, change: { type: "Note", id, title: id } });
const proposals = () => rows("proposals") as unknown as Doc<"proposals">[];
const target = async (id: string) =>
  (await targetOf(ctx, ws, id)) as NonNullable<Awaited<ReturnType<typeof targetOf>>>;

describe("one request, several changes", () => {
  test("`request` opens it, `request_id` adds to it; each change is a row of it", async () => {
    const a = await requestChange(ctx, ws, claude, add("ops/ttl"), {
      held: { request: { title: "Document the cache", message: "From the incident review." } },
    });
    expect(a.request_id).toMatch(/^changeRequests:/);
    expect(a.title).toBe("Document the cache");
    expect(a.url).toContain(`/dashboard/needs/approve/${a.request_id}`);
    const b = await requestChange(ctx, ws, claude, edit("ops/cache", "Cache, in full"), {
      held: { request_id: a.request_id },
    });
    expect(b.request_id).toBe(a.request_id);
    expect(proposals().map((p) => p.batch)).toEqual([a.request_id, a.request_id]);
    const [mine] = await requestsOf(ctx, ws, "maya");
    expect(mine).toMatchObject({
      request: a.request_id,
      title: "Document the cache",
      message: "From the incident review.",
      state: "waiting",
    });
    expect(mine?.changes.map((c) => [c.kind, c.id])).toEqual([
      ["add", "ops/ttl"],
      ["edit", "ops/cache"],
    ]);
  });

  test("without either, a write is a request of its own, as before", async () => {
    const r = await requestChange(ctx, ws, claude, edit("ops/cache", "C"));
    expect(r.request_id).toBe(r.request);
    expect(proposals()[0]?.batch).toBeUndefined();
  });

  test("a request of one gains a second change and becomes a request of several", async () => {
    const one = await requestChange(ctx, ws, claude, edit("ops/cache", "C"));
    const two = await requestChange(ctx, ws, claude, edit("ops/deploys", "D"), {
      held: { request_id: one.request },
    });
    expect(two.request_id).toMatch(/^changeRequests:/);
    expect(proposals().every((p) => p.batch === two.request_id)).toBe(true);
  });

  test(`at most ${BATCH_MAX} changes: the next is refused, naming the cap`, async () => {
    const first = await requestChange(ctx, ws, claude, add("n/0"), {
      held: { request: { title: "Many" } },
    });
    for (let i = 1; i < BATCH_MAX; i++) {
      await requestChange(ctx, ws, claude, add(`n/${i}`), {
        held: { request_id: first.request_id },
      });
    }
    await expect(
      requestChange(ctx, ws, claude, add("n/last"), { held: { request_id: first.request_id } }),
    ).rejects.toThrow(BATCH_FULL);
    expect(BATCH_FULL).toMatch(/Open a second request/);
  });

  test("another person's agent, or another agent of the same person, can't add to it", async () => {
    const r = await requestChange(ctx, ws, claude, add("ops/ttl"), {
      held: { request: { title: "T" } },
    });
    await expect(
      requestChange(ctx, ws, cursor, add("ops/other"), { held: { request_id: r.request_id } }),
    ).rejects.toThrow(/no open request/);
  });
});

describe("replacing: one open change per person, agent, and concept", () => {
  test("the same agent's second write replaces its first; another agent's stands apart", async () => {
    const a = await requestChange(ctx, ws, claude, edit("ops/cache", "One"));
    const b = await requestChange(ctx, ws, cursor, edit("ops/cache", "Two"));
    expect(b.request).not.toBe(a.request);
    const c = await requestChange(ctx, ws, claude, edit("ops/cache", "Three"));
    expect(c.request).toBe(a.request);
    expect(c.replaced).toBeTruthy();
    expect(proposals()).toHaveLength(2);
  });
});

describe("deciding", () => {
  test("approve applies every change, as its agent, with the approver and the request on each revision", async () => {
    const r = await requestChange(ctx, ws, claude, add("ops/ttl"), {
      held: { request: { title: "T" } },
    });
    await requestChange(ctx, ws, claude, edit("ops/cache", "New"), {
      held: { request_id: r.request_id },
    });
    expect(await decideChanges(ctx, ws, await target(r.request_id), "approve", admin)).toEqual({
      status: "approved",
    });
    const revs = rows("revisions").filter((x) => x.request);
    expect(revs.map((x) => [x.cid, x.client, x.approvedBy, x.batch])).toEqual([
      ["ops/ttl", "Claude Code", "ada", r.request_id],
      ["ops/cache", "Claude Code", "ada", r.request_id],
    ]);
    // The requester hears of it.
    expect(scheduled.some((s) => (s.args as { decision?: string }).decision === "approve")).toBe(
      true,
    );
  });

  test("a concept that moved on marks the request out of date, applies none, and returns it to its agent", async () => {
    const r = await requestChange(ctx, ws, claude, edit("ops/cache", "Mine"), {
      held: { request: { title: "T" } },
    });
    await requestChange(ctx, ws, claude, edit("ops/deploys", "Also"), {
      held: { request_id: r.request_id },
    });
    write("ops/cache", { title: "Someone else's" }, { by: "human", userId: "ada" });
    const out = await decideChanges(ctx, ws, await target(r.request_id), "approve", admin);
    expect(out).toMatchObject({ status: "out_of_date", out_of_date: ["ops/cache"] });
    expect(rows("revisions").some((x) => x.request)).toBe(false);
    expect((await requestsOf(ctx, ws, "maya"))[0]?.state).toBe("out_of_date");
  });

  test("send back needs a note; the agent sees it, writes again, and the request waits again", async () => {
    const r = await requestChange(ctx, ws, claude, edit("ops/cache", "Draft"), {
      held: { request: { title: "T" } },
    });
    await expect(
      decideChanges(ctx, ws, await target(r.request_id), "send_back", admin),
    ).rejects.toThrow(SEND_BACK_NOTE);
    await decideChanges(
      ctx,
      ws,
      await target(r.request_id),
      "send_back",
      admin,
      "Cite the incident.",
    );
    expect((await requestsOf(ctx, ws, "maya"))[0]).toMatchObject({
      state: "changes_requested",
      note: "Cite the incident.",
    });
    await requestChange(ctx, ws, claude, edit("ops/cache", "Draft, cited"), {
      held: { request_id: r.request_id },
    });
    const again = (await requestsOf(ctx, ws, "maya"))[0];
    expect(again?.state).toBe("waiting");
    expect(again?.note).toBeUndefined();
  });

  test("reject carries a reason; agents never approve; an Editor only when allowed, never their own", async () => {
    const r = await requestChange(ctx, ws, claude, edit("ops/cache", "X"));
    await expect(
      decideChanges(ctx, ws, await target(r.request), "approve", { userId: "ada", viaAgent: true }),
    ).rejects.toThrow(DECIDE_ON_DASHBOARD);
    await expect(
      decideChanges(ctx, ws, await target(r.request), "approve", { userId: "bo", viaAgent: false }),
    ).rejects.toThrow(/admin/);
    ws.editorApprovals = true;
    await expect(
      decideChanges(ctx, ws, await target(r.request), "approve", {
        userId: "maya",
        viaAgent: false,
      }),
    ).rejects.toThrow(OWN_EDITOR);
    expect(
      await decideChanges(
        ctx,
        ws,
        await target(r.request),
        "reject",
        { userId: "bo", viaAgent: false },
        "Not yet.",
      ),
    ).toEqual({ status: "rejected" });
    expect((await requestsOf(ctx, ws, "maya"))[0]).toMatchObject({
      state: "rejected",
      note: "Not yet.",
    });
  });

  test("withdraw: its own agent, or its person on the dashboard; another agent is refused", async () => {
    const r = await requestChange(ctx, ws, claude, edit("ops/cache", "X"));
    await expect(
      decideChanges(ctx, ws, await target(r.request), "withdraw", {
        userId: "maya",
        client: "Cursor",
        viaAgent: true,
      }),
    ).rejects.toThrow(NOT_YOURS);
    await expect(
      decideChanges(ctx, ws, await target(r.request), "withdraw", {
        userId: "bo",
        viaAgent: false,
      }),
    ).rejects.toThrow(NOT_YOURS);
    expect(
      await decideChanges(ctx, ws, await target(r.request), "withdraw", {
        userId: "maya",
        client: "Claude Code",
        viaAgent: true,
      }),
    ).toEqual({ status: "withdrawn" });
    expect((await requestsOf(ctx, ws, "maya"))[0]?.state).toBe("withdrawn");
  });
});

describe("revert", () => {
  test("an approved edit goes back to the version before it, as a new revision", async () => {
    const r = await requestChange(ctx, ws, claude, edit("ops/cache", "Changed"));
    await decideChanges(ctx, ws, await target(r.request), "approve", admin);
    expect(await revertIn(ctx, ws, "ada", r.request)).toEqual({ reverted: ["ops/cache"] });
    const c = rows("concepts").find((x) => x.cid === "ops/cache");
    expect(c?.title).toBe("Cache");
  });

  test("an approved add of a new concept reverts to its deletion; a deletion can't be reverted", async () => {
    const r = await requestChange(ctx, ws, claude, add("ops/ttl"));
    await decideChanges(ctx, ws, await target(r.request), "approve", admin);
    const plan = await revertPlan(ctx, ws, proposals()[0] as Doc<"proposals">);
    expect(plan).toMatchObject({ request: { kind: "delete", id: "ops/ttl" } });
    const d = await requestChange(ctx, ws, claude, { kind: "delete", id: "ops/deploys" });
    await decideChanges(ctx, ws, await target(d.request), "approve", admin);
    const gone = proposals().find((p) => p._id === d.request) as Doc<"proposals">;
    expect(await revertPlan(ctx, ws, gone)).toEqual({
      refused: expect.stringMatching(/can't be undone/),
    });
  });

  test("refused when the concept changed since; someone who can't approve files a request instead", async () => {
    const r = await requestChange(ctx, ws, claude, edit("ops/cache", "Changed"));
    await decideChanges(ctx, ws, await target(r.request), "approve", admin);
    // An Editor's revert, while approvals are on, waits as a request.
    const filed = await revertIn(ctx, ws, "bo", r.request);
    expect(filed).toMatchObject({ requested: true });
    write("ops/cache", { title: "Later" }, { by: "human", userId: "ada" });
    await expect(revertIn(ctx, ws, "ada", r.request)).rejects.toThrow(/changed after/);
  });
});

describe("the notice to those who approve", () => {
  test("one scheduled for many requests in the hour", async () => {
    await requestChange(ctx, ws, claude, edit("ops/cache", "A"));
    await requestChange(ctx, ws, cursor, edit("ops/deploys", "B"));
    await scheduleNotice(ctx, ws._id as Id<"workspaces">);
    const notices = scheduled.filter((s) => (s.args as { userId?: string }).userId === undefined);
    expect(notices).toHaveLength(1);
    expect(ws.approvalNoticeDue).toBeDefined();
  });
});
