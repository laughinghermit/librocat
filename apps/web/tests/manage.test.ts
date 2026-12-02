/**
 * Managing a library through an Admin's agent (convex/manage.ts, the MCP's
 * `manage_library`): who may, the preview that comes before any change, and
 * the seats an invite needs. The rules run over a small in-memory stand-in
 * for Convex's ctx, so the role is the library's, never the call's.
 */

import { describe, expect, test } from "vitest";
import type { Doc } from "../convex/_generated/dataModel";
import type { MutationCtx } from "../convex/_generated/server";
import {
  cleanEmail,
  findMember,
  inviteEmail,
  inviteRefusal,
  invitesWaitingIn,
  type Member,
  manageIn,
  onlyAdmin,
  previewOf,
  requestOf,
  revokeInviteIn,
} from "../convex/manage";
import { timeLeft } from "../src/lib/utils";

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
    { action: "invite", email: "maya@example.com" },
    { action: "revoke_invite", email: "maya@example.com" },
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
    expect(onlyAdmin("invite", ["Ada"])).toBe(
      "Only an admin of this library can invite people. Ask Ada.",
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

  test("set_editor_approvals: an agent turns it off, after a preview, but never on", async () => {
    const { ctx, ws } = library();
    expect(() => requestOf({ action: "set_editor_approvals", on: true })).toThrow(
      "Letting Editors approve changes is done by an Admin in the dashboard: Settings › Library.",
    );
    const off = requestOf({ action: "set_editor_approvals", on: false });
    expect(await manageIn(ctx, ws, "ada", off, true)).toEqual({
      unchanged: true,
      note: "Editors already don't approve changes here.",
    });
    ws.editorApprovals = true;
    expect(await manageIn(ctx, ws, "ada", off, false)).toMatchObject({
      preview: expect.stringMatching(/^Stop the Editors of "Acme" approving change requests/),
    });
    expect(ws.editorApprovals).toBe(true);
    expect(await manageIn(ctx, ws, "ada", off, true)).toEqual({
      done: true,
      editor_approvals: false,
    });
    expect(ws.editorApprovals).toBe(false);
    await expect(manageIn(ctx, ws, "di", off, true)).rejects.toThrow(
      /Only an admin of this library can let Editors approve changes, or stop them/,
    );
  });

  test("an invite previews the email to a third party and the seat; confirmed, it's saved and sent", async () => {
    const { ctx, ws, tables, scheduled } = library({ seats: 5 });
    const call = requestOf({ action: "invite", email: " Maya@Example.com ", role: "reader" });
    const preview = (await manageIn(ctx, ws, "ada", call, false)) as { preview: string };
    expect(preview.preview).toBe(
      'Email an invite to maya@example.com to join "Acme" as a Reader (they and their ' +
        "agents only read it). librocat sends it from mail@librocat.com, naming you as the " +
        "one who invited them; its link works only for that address, for 7 days. It holds " +
        "1 of 1 free seat (5 on the plan) until they join or it expires.",
    );
    expect(tables.invites).toEqual([]);
    expect(scheduled).toEqual([]);

    const done = await manageIn(ctx, ws, "ada", call, true);
    expect(done).toMatchObject({ done: true, invited: "maya@example.com", role: "reader" });
    expect(tables.invites).toHaveLength(1);
    expect(tables.invites?.[0]).toMatchObject({
      email: "maya@example.com",
      role: "reader",
      createdBy: "ada",
      expiresAt: expect.any(Number),
    });
    expect(scheduled).toEqual([
      expect.objectContaining({
        to: "maya@example.com",
        subject: "Ada invited you to Acme on librocat",
        text: expect.stringContaining(`/invite/${tables.invites?.[0]?.code}`),
      }),
      // Its row, and the address, go when its days are over.
      { id: tables.invites?.[0]?._id },
    ]);
  });

  test("invite refuses someone already in, and a malformed address", async () => {
    const { ctx, ws } = library();
    await expect(
      manageIn(ctx, ws, "ada", requestOf({ action: "invite", email: "DI@example.com" }), false),
    ).rejects.toThrow("di@example.com is already in this library");
    expect(() => cleanEmail("not an email")).toThrow(/isn't an email address/);
    expect(() => requestOf({ action: "invite", email: "x@y.z", role: "admin" })).toThrow(
      /Editor or a Reader/,
    );
    expect(() => requestOf({ action: "set_role", person: "Di" })).toThrow(
      "`set_role` needs `role`",
    );
  });
});

describe("an invite needs a free seat", () => {
  test("a full Team is refused, and invites waiting hold seats", async () => {
    // 4 people on 5 seats: one invite fits, the second doesn't.
    const { ctx, ws, tables } = library({ seats: 5 });
    await manageIn(ctx, ws, "ada", requestOf({ action: "invite", email: "a@example.com" }), true);
    await expect(
      manageIn(ctx, ws, "ada", requestOf({ action: "invite", email: "b@example.com" }), false),
    ).rejects.toThrow(
      "Acme has no free seat for an invite: 5 on its plan (4 taken and 1 invite waiting). " +
        "An admin adds a seat on the Billing page.",
    );
    // Inviting the same person again replaces their invite: no second seat.
    const again = await manageIn(
      ctx,
      ws,
      "ada",
      requestOf({ action: "invite", email: "a@example.com" }),
      false,
    );
    expect((again as { preview: string }).preview).toMatch(
      /It replaces the invite already sent to a@example\.com\.$/,
    );
    await manageIn(ctx, ws, "ada", requestOf({ action: "invite", email: "a@example.com" }), true);
    expect(tables.invites).toHaveLength(1);
  });

  test("an expired invite holds no seat", async () => {
    const { ctx, ws, tables } = library({ seats: 5 });
    tables.invites?.push({
      _id: "invites:old",
      workspaceId: ws._id,
      code: "old",
      createdBy: "ada",
      email: "late@example.com",
      expiresAt: Date.now() - 1,
    });
    await manageIn(ctx, ws, "ada", requestOf({ action: "invite", email: "b@example.com" }), true);
    // The expired one is cleared when the next goes.
    expect(tables.invites?.map((r) => r.email)).toEqual(["b@example.com"]);
  });

  test("a plan of one seat has no invites", () => {
    expect(inviteRefusal({ total: 1, used: 1, waiting: 0 }, "Mine")).toBe(
      "invites need the Team plan: choose it on the Billing page",
    );
    expect(inviteRefusal({ total: 3, used: 2, waiting: 0 }, "Mine")).toBeNull();
    expect(inviteRefusal({ total: 3, used: 3, waiting: 0 }, "Mine")).toBe(
      "Mine has no free seat for an invite: 3 on its plan. An admin adds a seat on the Billing page.",
    );
  });
});

describe("the invites waiting, and revoking one", () => {
  const waiting = (tables: Record<string, Row[]>, email: string, expiresAt: number) =>
    tables.invites?.push({
      _id: `invites:${email}`,
      workspaceId: "ws:1",
      code: email,
      createdBy: "bo",
      role: "reader",
      email,
      expiresAt,
    });

  test("an Admin lists the emailed invites still waiting, with who sent each; not the share link or an expired one", async () => {
    const { ctx, ws, tables } = library();
    const later = Date.now() + 3 * 86_400_000;
    tables.invites?.push({
      _id: "invites:link",
      workspaceId: ws._id,
      code: "link",
      createdBy: "ada",
    });
    waiting(tables, "maya@example.com", later);
    waiting(tables, "late@example.com", Date.now() - 1);
    expect(await invitesWaitingIn(ctx, ws, "ada")).toEqual([
      { email: "maya@example.com", role: "reader", expiresAt: later, invitedBy: "Bo" },
    ]);
    // Not an Editor's or a Reader's to see.
    for (const who of ["cy", "di"]) {
      await expect(invitesWaitingIn(ctx, ws, who)).rejects.toThrow(/^Only an admin/);
    }
  });

  test("revoke_invite previews, then deletes the row and its address on confirm", async () => {
    const { ctx, ws, tables } = library();
    waiting(tables, "maya@example.com", Date.now() + 86_400_000);
    const call = requestOf({ action: "revoke_invite", email: " MAYA@example.com " });
    expect(await manageIn(ctx, ws, "ada", call, false)).toMatchObject({
      preview:
        'Revoke the invite emailed to maya@example.com for "Acme": its link stops working, ' +
        "its seat is free again, and librocat deletes the address. They aren't told.",
    });
    expect(tables.invites).toHaveLength(1);
    expect(await manageIn(ctx, ws, "ada", call, true)).toEqual({
      done: true,
      revoked: "maya@example.com",
    });
    expect(tables.invites).toEqual([]);
    // Nothing waiting for that address any more.
    await expect(manageIn(ctx, ws, "ada", call, false)).rejects.toThrow(
      "no invite is waiting for maya@example.com",
    );
    expect(() => requestOf({ action: "revoke_invite" })).toThrow("`revoke_invite` needs `email`");
  });

  test("the dashboard's revoke goes through the same rules: an Admin's, and only the emailed invite", async () => {
    const { ctx, ws, tables } = library();
    tables.invites?.push({
      _id: "invites:link",
      workspaceId: ws._id,
      code: "link",
      createdBy: "ada",
    });
    waiting(tables, "maya@example.com", Date.now() + 86_400_000);
    await expect(revokeInviteIn(ctx, ws, "cy", "maya@example.com")).rejects.toThrow(
      /^Only an admin of this library can revoke an invite\. Ask Ada or Bo\.$/,
    );
    expect(tables.invites).toHaveLength(2);
    expect(await revokeInviteIn(ctx, ws, "bo", "maya@example.com")).toBe("maya@example.com");
    expect(tables.invites?.map((r) => r._id)).toEqual(["invites:link"]);
    await expect(revokeInviteIn(ctx, ws, "bo", "maya@example.com")).rejects.toThrow(
      /no invite is waiting/,
    );
  });

  test("the time an invite has left, as the row says it", () => {
    const now = Date.UTC(2026, 11, 2);
    expect(timeLeft(now + 7 * 86_400_000, now)).toBe("7 days left");
    expect(timeLeft(now + 86_400_000 + 5, now)).toBe("1 day left");
    expect(timeLeft(now + 3_600_000, now)).toBe("less than a day left");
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

  test("the invite email says who, where, as what, and for how long", () => {
    const { subject, text } = inviteEmail({
      library: "Acme",
      inviter: "Ada",
      role: "editor",
      url: "https://librocat.com/invite/abc",
      email: "maya@example.com",
    });
    expect(subject).toBe("Ada invited you to Acme on librocat");
    expect(text).toContain('Ada invited you to join "Acme" on librocat as an Editor');
    expect(text).toContain("Join: https://librocat.com/invite/abc");
    expect(text).toContain("works only for maya@example.com, for 7 days");
    expect(text).not.toMatch(/Jev|librocat Cloud/);
  });
});
