/**
 * Managing a library through an Admin's agent (convex/manage.ts, the MCP's
 * `manage_library`): who may, the preview that comes before any change, that
 * Approve changes goes on but never off, and that invites stay on the
 * dashboard. The rules run over a small in-memory stand-in
 * for Convex's ctx, so the role is the library's, never the call's.
 */

import { describe, expect, test } from "vitest";
import type { Doc } from "../convex/_generated/dataModel";
import type { MutationCtx } from "../convex/_generated/server";
import {
  findMember,
  type Member,
  manageIn,
  onlyAdmin,
  previewOf,
  requestOf,
} from "../convex/manage";

type Row = Record<string, unknown> & { _id: string };

/** A ctx over in-memory tables: indexes by equality, patch, insert, delete, people, the limiter, the scheduler. */
function fakeCtx(
  tables: Record<string, Row[]>,
  people: { id: string; name: string; email: string }[],
) {
  let next = 0;
  const scheduled: unknown[] = [];
  const rows = (table: string) => {
    tables[table] ??= [];
    return tables[table] as Row[];
  };
  const find = (id: string) =>
    Object.values(tables)
      .flat()
      .find((r) => r._id === id);
  const query = (table: string) => {
    const eqs: [string, unknown][] = [];
    type Eq = { eq(field: string, value: unknown): Eq };
    const q: Eq = {
      eq(field, value) {
        eqs.push([field, value]);
        return q;
      },
    };
    const hits = () => rows(table).filter((r) => eqs.every(([f, v]) => r[f] === v));
    return {
      withIndex(_name: string, by?: (q: Eq) => unknown) {
        by?.(q);
        return {
          collect: async () => hits(),
          take: async (n: number) => hits().slice(0, n),
          first: async () => hits()[0] ?? null,
          unique: async () => hits()[0] ?? null,
        };
      },
    };
  };
  const ctx = {
    db: {
      query,
      get: async (id: string) => find(id) ?? null,
      patch: async (id: string, fields: Record<string, unknown>) => {
        Object.assign(find(id) as Row, fields);
      },
      insert: async (table: string, doc: Record<string, unknown>) => {
        const _id = `${table}:${next++}`;
        rows(table).push({ _id, _creationTime: Date.now(), ...doc });
        return _id;
      },
      delete: async (id: string) => {
        for (const t of Object.keys(tables)) tables[t] = rows(t).filter((r) => r._id !== id);
      },
    },
    // peopleOf (components.betterAuth.users.byIds).
    runQuery: async (_fn: unknown, { ids }: { ids: string[] }) =>
      people.filter((p) => ids.includes(p.id)),
    // The rate limiter's component: always room.
    runMutation: async () => ({ ok: true, retryAfter: 0 }),
    scheduler: {
      runAfter: async (_ms: number, _fn: unknown, args: unknown) => {
        scheduled.push(args);
      },
      runAt: async (_at: number, _fn: unknown, args: unknown) => {
        scheduled.push(args);
      },
    },
  };
  return { ctx: ctx as unknown as MutationCtx, scheduled };
}

/** A Team library of `seats`, its owner Ada (admin), Bo (admin), Cy (Editor), Di (Reader). */
function library({ seats = 5, approvals = false } = {}) {
  const ws = {
    _id: "ws:1",
    name: "Acme",
    slug: "acme-abc123",
    plan: "team",
    seats,
    ownerId: "ada",
    approvals,
    subscriptionStatus: "active",
  } as unknown as Doc<"workspaces">;
  const member = (userId: string, role: string) => ({
    _id: `m:${userId}`,
    workspaceId: ws._id,
    userId,
    role,
  });
  const tables: Record<string, Row[]> = {
    workspaces: [ws as unknown as Row],
    members: [
      member("ada", "admin"),
      member("bo", "admin"),
      member("cy", "member"),
      member("di", "reader"),
    ],
    invites: [],
  };
  const people = [
    { id: "ada", name: "Ada", email: "ada@example.com" },
    { id: "bo", name: "Bo", email: "bo@example.com" },
    { id: "cy", name: "cy@example.com", email: "cy@example.com" },
    { id: "di", name: "Di", email: "di@example.com" },
  ];
  return { ws, tables, ...fakeCtx(tables, people) };
}

const roleOf = (tables: Record<string, Row[]>, userId: string) =>
  tables.members?.find((m) => m.userId === userId)?.role;

describe("only an Admin manages the library", () => {
  const calls = [
    { action: "rename", name: "Acme Docs" },
    { action: "set_approvals", on: true },
    { action: "set_role", person: "di@example.com", role: "editor" },
  ] as const;

  for (const call of calls) {
    test(`${call.action}: an Editor's and a Reader's agents are refused, with whom to ask`, async () => {
      for (const who of ["cy", "di"]) {
        const { ctx, ws, tables, scheduled } = library();
        const before = JSON.stringify(tables);
        await expect(manageIn(ctx, ws, who, requestOf(call), true)).rejects.toThrow(
          /^Only an admin of this library can .+\. Ask Ada or Bo\.$/,
        );
        expect(JSON.stringify(tables)).toBe(before);
        expect(scheduled).toEqual([]);
      }
    });
  }

  test("someone not in the library is refused too", async () => {
    const { ctx, ws } = library();
    await expect(
      manageIn(ctx, ws, "stranger", requestOf({ action: "rename", name: "Mine" }), true),
    ).rejects.toThrow(/Only an admin/);
  });

  test("an Admin who isn't the owner may; the owner may", async () => {
    const a = library();
    expect(await manageIn(a.ctx, a.ws, "bo", requestOf(calls[0]), true)).toMatchObject({
      done: true,
      library: { name: "Acme Docs", slug: "acme-abc123" },
    });
    expect(a.ws.name).toBe("Acme Docs");
    const b = library();
    expect(await manageIn(b.ctx, b.ws, "ada", requestOf(calls[1]), true)).toEqual({
      done: true,
      approvals: true,
    });
    expect(b.ws.approvals).toBe(true);
  });

  test("the owner's role never changes, and no admin changes their own", async () => {
    const { ctx, ws, tables } = library();
    await expect(
      manageIn(
        ctx,
        ws,
        "bo",
        requestOf({ action: "set_role", person: "Ada", role: "reader" }),
        true,
      ),
    ).rejects.toThrow("the library's owner is always an admin");
    await expect(
      manageIn(
        ctx,
        ws,
        "bo",
        requestOf({ action: "set_role", person: "Bo", role: "editor" }),
        true,
      ),
    ).rejects.toThrow("another admin changes your role");
    expect(roleOf(tables, "bo")).toBe("admin");
  });

  test("the refusal names Admins by the names they gave, never an email", () => {
    expect(onlyAdmin("rename", ["Ada"])).toBe(
      "Only an admin of this library can rename it. Ask Ada.",
    );
    expect(onlyAdmin("set_role", [])).toBe(
      "Only an admin of this library can change someone's role. Ask one of its admins.",
    );
    expect(onlyAdmin("rename", ["Ada", "Bo", "Cy"])).toMatch(/Ask Ada, Bo or Cy\.$/);
  });
});

describe("a preview first, then the change on confirm", () => {
  test("without confirm nothing changes and the preview says what will", async () => {
    const { ctx, ws, tables } = library();
    const call = requestOf({ action: "set_role", person: "di@example.com", role: "editor" });
    const out = await manageIn(ctx, ws, "ada", call, false);
    expect(out).toEqual({
      preview:
        'Make Di (di@example.com) an Editor in "Acme", instead of a Reader: they and their ' +
        "agents read it and add to it.",
      confirm: expect.stringMatching(/Show the person this preview.+confirm: true/),
    });
    expect(roleOf(tables, "di")).toBe("reader");
    expect(await manageIn(ctx, ws, "ada", call, true)).toEqual({
      done: true,
      person: "Di",
      role: "editor",
    });
    expect(roleOf(tables, "di")).toBe("member");
  });

  test("set_approvals: an agent turns it on, after a preview, but never off", async () => {
    const { ctx, ws } = library();
    const on = requestOf({ action: "set_approvals", on: true });
    expect(await manageIn(ctx, ws, "ada", on, false)).toMatchObject({
      preview: expect.stringMatching(/^Turn Approve changes on for "Acme"/),
    });
    expect(ws.approvals).toBe(false);
    expect(await manageIn(ctx, ws, "ada", on, true)).toEqual({ done: true, approvals: true });
    expect(ws.approvals).toBe(true);
    // Already on: nothing to confirm.
    expect(await manageIn(ctx, ws, "ada", on, true)).toEqual({
      unchanged: true,
      note: "Approve changes is already on.",
    });
    // Off is the dashboard's, even for an Admin's agent with confirm.
    expect(() => requestOf({ action: "set_approvals", on: false })).toThrow(
      "Turning approvals off is done by an Admin in the dashboard: Settings › Library.",
    );
    expect(ws.approvals).toBe(true);
  });
});

describe("invites stay on the dashboard", () => {
  test("asking to invite says where an Admin does it, and changes nothing", async () => {
    const { tables } = library();
    expect(() => requestOf({ action: "invite" })).toThrow(
      "Invites are made by an Admin in the dashboard: Settings › Team " +
        "(https://librocat.com/dashboard/settings/team).",
    );
    expect(tables.invites).toEqual([]);
  });
});

describe("the words", () => {
  const members: Member[] = [
    { userId: "a", name: "Ada", email: "ada@example.com", role: "admin", owner: true },
    { userId: "b", name: "Sam", email: "sam1@example.com", role: "editor", owner: false },
    { userId: "c", name: "Sam", email: "sam2@example.com", role: "reader", owner: false },
  ];

  test("findMember takes an email or a unique name", () => {
    expect(findMember(members, "ADA@example.com").userId).toBe("a");
    expect(findMember(members, "ada").userId).toBe("a");
    expect(() => findMember(members, "Sam")).toThrow(/more than one person.+use their email/);
    expect(() => findMember(members, "Zoe")).toThrow(/no one called "Zoe"/);
  });

  test("a rename keeps every agent's URL, and says so", () => {
    expect(previewOf({ action: "rename", name: "Acme Docs" }, { library: "Acme" })).toBe(
      'Rename the library "Acme" to "Acme Docs". Its address stays the same, so every ' +
        "agent's MCP URL keeps working.",
    );
  });
});
