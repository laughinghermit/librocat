/**
 * The dashboard's teams and libraries against a running Convex deployment,
 * as tests/dashboard.e2e.test.ts: agents listed across libraries, roles,
 * several libraries, invites and seats, leaving and deleting, and a Team
 * that covers its owner's libraries.
 *   LIBROCAT_E2E_CONVEX_URL=http://127.0.0.1:3210 pnpm test dashboard-teams
 */

import { ConvexHttpClient } from "convex/browser";
import { expect } from "vitest";
import { api } from "../convex/_generated/api";
import { historyOf, person, run, runDev, runDevJson, signIn, url } from "./dashboard-support";

run(
  "Connect lists every agent in your libraries: yours first, then your teammates', last used first, by name",
  async () => {
    const client = new ConvexHttpClient(url as string);
    const me = signIn(client, "agents");
    // The demo library: three teammates with their agents, and you as an admin.
    runDevJson("dev:seedDemo", { email: me.email });
    const agents = await client.query(api.agents.list, {});
    // Yours first (the ones you can disconnect), then your teammates'.
    const firstTeammate = agents.findIndex((a) => !a.you);
    expect(firstTeammate).toBeGreaterThan(0);
    expect(agents.slice(firstTeammate).every((a) => !a.you)).toBe(true);
    // Each newest first: by last use, never used last.
    for (const group of [agents.slice(0, firstTeammate), agents.slice(firstTeammate)]) {
      const used = group.map((a) => a.usedAt ?? 0);
      expect(used).toEqual([...used].sort((a, b) => b - a));
    }
    expect(agents).toContainEqual(
      expect.objectContaining({
        app: "ChatGPT",
        person: "Gabriella",
        you: false,
        library: "Acme engineering",
      }),
    );
    expect(agents.filter((a) => !a.you).map((a) => a.person)).toEqual(
      expect.arrayContaining(["Maya", "Gabriella", "Omar"]),
    );
    expect(agents.some((a) => a.usedAt === null)).toBe(true);
    // A teammate's agent is theirs to disconnect: revoking it from here changes nothing.
    const theirs = agents.find((a) => a.person === "Gabriella" && a.app === "ChatGPT");
    await person(client).mutation(api.agents.revoke, { clientId: theirs?.clientId as string });
    expect(await client.query(api.agents.list, {})).toContainEqual(
      expect.objectContaining({ app: "ChatGPT", person: "Gabriella" }),
    );
  },
  120_000,
);

run(
  "roles: a Reader and their agent read the library but change nothing; an admin sets roles",
  async () => {
    const owner = new ConvexHttpClient(url as string);
    const { userId: ownerId } = signIn(owner, "roles-owner");
    const wsId = await owner.mutation(api.workspaces.ensure, {});
    runDev("dev:setPlan", { workspaceId: wsId, plan: "team" });
    await owner.mutation(api.mcp.ingest, {
      type: "Note",
      id: "roles/hello",
      title: "Hello",
      body: "Read me.",
    });
    // An invite link for Readers: who joins with it reads.
    const code = await person(owner).mutation(api.team.createInvite, { role: "reader" });
    expect((await owner.query(api.team.overview, {})).inviteRole).toBe("reader");
    const reader = new ConvexHttpClient(url as string);
    const { userId: readerId } = signIn(reader, "roles-reader");
    expect(await person(reader).mutation(api.team.accept, { code })).toBe(wsId);

    // Their agent reads, and knows it only reads...
    expect((await reader.mutation(api.mcp.status, {})).library.role).toBe("reader");
    const hits = await reader.mutation(api.mcp.searchWords, { query: "hello" });
    expect(hits.map((h: { id: string }) => h.id)).toContain("roles/hello");
    expect((await reader.mutation(api.mcp.get, { id: "roles/hello" }))?.title).toBe("Hello");
    // ...and changes nothing, through any door its token opens.
    const readOnly = /can read this library but not change it/;
    await expect(
      reader.mutation(api.mcp.ingest, { type: "Note", id: "roles/mine", title: "Mine" }),
    ).rejects.toThrow(readOnly);
    await expect(
      reader.mutation(api.mcp.update, { id: "roles/hello", body: "Changed." }),
    ).rejects.toThrow(readOnly);
    await expect(reader.mutation(api.mcp.remove, { id: "roles/hello" })).rejects.toThrow(readOnly);
    await expect(
      reader.mutation(api.mcp.addSource, {
        title: "Notes",
        text: "Kept.",
        location: "https://example.com/notes",
      }),
    ).rejects.toThrow(readOnly);
    // A link isn't fetched, counted, or stored first.
    await expect(
      reader.action(api.fetching.addSourceFromUrl, { location: "https://example.com/" }),
    ).rejects.toThrow(readOnly);
    await expect(
      reader.mutation(api.sources.uploadUrl, { name: "a.txt", size: 10 }),
    ).rejects.toThrow(readOnly);
    await expect(person(reader).mutation(api.concepts.deleteAll, {})).rejects.toThrow(/admins/);
    expect((await owner.query(api.team.overview, {})).members).toContainEqual(
      expect.objectContaining({ userId: readerId, role: "reader" }),
    );

    // Only an admin changes a role: made an Editor, they write.
    await expect(
      person(reader).mutation(api.team.setRole, { userId: readerId, role: "member" }),
    ).rejects.toThrow(/admin/);
    await person(owner).mutation(api.team.setRole, { userId: readerId, role: "member" });
    expect((await reader.mutation(api.mcp.status, {})).library.role).toBe("editor");
    await reader.mutation(api.mcp.ingest, { type: "Note", id: "roles/mine", title: "Mine" });
    // An Editor still can't empty the library; the owner stays an admin, and
    // an admin doesn't change their own role.
    await expect(person(reader).mutation(api.concepts.deleteAll, {})).rejects.toThrow(/admins/);
    await expect(
      person(owner).mutation(api.team.setRole, { userId: ownerId, role: "reader" }),
    ).rejects.toThrow(/owner/);
  },
  60_000,
);

run(
  "several libraries: each has its own slug, agents keep the default, and only members reach one",
  async () => {
    const client = new ConvexHttpClient(url as string);
    signIn(client, "libs");
    const first = await client.mutation(api.workspaces.ensure, {});
    // One Free library each: the first takes a plan, so a second can be made.
    runDev("dev:setPlan", { workspaceId: first, plan: "individual" });
    // A second library; the dashboard switches to it.
    const acme = await person(client).mutation(api.workspaces.createLibrary, { name: "Acme docs" });
    expect(acme.slug).toMatch(/^acme-docs-[a-z0-9]{6}$/);
    const listed = await client.query(api.workspaces.libraries, {});
    expect(listed.map((l) => [l.name, l.current, l.default])).toEqual([
      ["My library", false, true],
      ["Acme docs", true, false],
    ]);

    // Agents: no library means the default; `library` names another.
    await client.mutation(api.mcp.ingest, { type: "Note", id: "n/default", title: "Default" });
    await client.mutation(api.mcp.ingest, {
      library: acme.slug,
      type: "Note",
      id: "n/acme",
      title: "Acme",
    });
    const ids = (rows: { id: string }[]) => rows.map((r) => r.id);
    expect(ids(await client.mutation(api.mcp.list, {}))).toEqual(["n/default"]);
    expect(ids(await client.mutation(api.mcp.list, { library: acme.slug }))).toEqual(["n/acme"]);
    // The dashboard shows the current library, and switching moves only it.
    expect(ids((await client.mutation(api.concepts.list, { cursor: null })).concepts)).toEqual([
      "n/acme",
    ]);
    await person(client).mutation(api.workspaces.switchLibrary, { id: first });
    expect(ids((await client.mutation(api.concepts.list, { cursor: null })).concepts)).toEqual([
      "n/default",
    ]);
    const status = await client.mutation(api.mcp.status, { library: acme.slug });
    expect(status.library).toEqual({ name: "Acme docs", slug: acme.slug, role: "admin" });
    expect(status.libraries.map((l) => l.slug)).toEqual([expect.any(String), acme.slug]);

    // Not a member, or no such library: refused, never a fallback.
    const stranger = new ConvexHttpClient(url as string);
    signIn(stranger, "libs-stranger");
    await expect(stranger.mutation(api.mcp.list, { library: acme.slug })).rejects.toThrow(
      /no library/,
    );
    await expect(client.mutation(api.mcp.list, { library: "nope-000000" })).rejects.toThrow(
      /no library/,
    );
    // One Free library is the most one person can own.
    await expect(
      person(client).mutation(api.workspaces.createLibrary, { name: "Third" }),
    ).rejects.toThrow(/a Free library, the most/);

    // Renaming keeps the slug; deleting ends access at once, rows in slices.
    await person(client).mutation(api.workspaces.switchLibrary, { id: acme.id });
    await person(client).mutation(api.workspaces.renameLibrary, { name: "Acme knowledge" });
    expect((await client.mutation(api.mcp.status, { library: acme.slug })).library.name).toBe(
      "Acme knowledge",
    );
    await person(client).mutation(api.workspaces.deleteLibrary, { id: acme.id });
    await expect(client.mutation(api.mcp.list, { library: acme.slug })).rejects.toThrow(
      /no library/,
    );
    expect((await client.query(api.workspaces.libraries, {})).map((l) => l.name)).toEqual([
      "My library",
    ]);
    expect(ids((await client.mutation(api.concepts.list, { cursor: null })).concepts)).toEqual([
      "n/default",
    ]);
    let gone = false;
    for (let i = 0; i < 30 && !gone; i++) {
      gone = runDevJson("dev:libraryGone", { workspaceId: acme.id }) === true;
      if (!gone) await new Promise((r) => setTimeout(r, 300));
    }
    expect(gone).toBe(true);

    // Deleting the last one leaves a new, empty library at once, not none
    // (the deleted one's row outlives the call, and must not count).
    await person(client).mutation(api.workspaces.deleteLibrary, { id: first });
    const left = await client.query(api.workspaces.libraries, {});
    expect(left).toHaveLength(1);
    expect(left[0].id).not.toBe(first);
    expect(ids((await client.mutation(api.concepts.list, { cursor: null })).concepts)).toEqual([]);
  },
  60_000,
);

run(
  "teams: an invite link lets a second person join, their writes carry their name, and they can be removed",
  async () => {
    const owner = new ConvexHttpClient(url as string);
    signIn(owner, "team-owner");
    const wsId = await owner.mutation(api.workspaces.ensure, {});
    // Only the Team plan has seats to share.
    await expect(person(owner).mutation(api.team.createInvite, {})).rejects.toThrow(/Team plan/);
    runDev("dev:setPlan", { workspaceId: wsId, plan: "team" });
    const code = await person(owner).mutation(api.team.createInvite, {});
    expect(code).toMatch(/^[0-9a-f]{36}$/);

    const mate = new ConvexHttpClient(url as string);
    const { userId: mateId, email: mateEmail } = signIn(mate, "team-mate");
    expect((await mate.query(api.team.invite, { code }))?.workspace).toBe("My library");
    // The mate's own (empty) library folds away when they join.
    expect(await person(mate).mutation(api.team.accept, { code })).toBe(wsId);
    expect((await mate.query(api.workspaces.me, {}))?.workspace?.id).toBe(wsId);

    const team = await owner.query(api.team.overview, {});
    expect(team.members.map((m) => m.role).sort()).toEqual(["admin", "editor"]);
    // A Team library with no subscription behind it (dev:setPlan) has the minimum seats.
    expect(team.seats).toBe(3);
    // Billing is the admin's: a member can't start a checkout or open the
    // Stripe portal, where the library's plan is cancelled.
    await expect(
      person(mate).action(api.stripe.createCheckoutSession, { plan: "team" }),
    ).rejects.toThrow(/only a library's admin/);
    await expect(person(mate).action(api.stripe.createPortalSession, {})).rejects.toThrow(
      /only a library's admin/,
    );

    // A write by the mate is attributed to the mate, through their agent.
    await mate.mutation(api.mcp.ingest, {
      type: "Note",
      id: "team/hello",
      title: "Hi",
      body: "Notes for the team.",
    });
    const hist = await historyOf(owner, { id: "team/hello" });
    expect(hist.revisions[0]?.client).toBe("librocat e2e");

    // Author entry (Cutter's object D): list and search by writer, a person
    // by email or "me", an agent by name.
    await owner.mutation(api.mcp.ingest, {
      type: "Note",
      id: "team/owner",
      title: "Mine",
      body: "More notes for the team.",
    });
    const ids = (rows: { id: string }[]) => rows.map((r) => r.id).sort();
    expect(ids(await owner.mutation(api.mcp.list, { author: mateEmail }))).toEqual(["team/hello"]);
    expect(ids(await mate.mutation(api.mcp.list, { author: "me" }))).toEqual(["team/hello"]);
    expect(ids(await owner.mutation(api.mcp.list, { author: "LIBROCAT E2E" }))).toEqual([
      "team/hello",
      "team/owner",
    ]);
    expect(await owner.mutation(api.mcp.list, { author: "stranger@example.com" })).toEqual([]);
    expect(
      ids(await owner.action(api.mcp.search, { query: "team", author: `human:${mateEmail}` })),
    ).toEqual(["team/hello"]);
    expect((await owner.mutation(api.mcp.get, { id: "team/hello" }))?.authors).toEqual([
      `human:${mateEmail}`,
      "librocat e2e",
    ]);

    // A teammate whose own library holds knowledge keeps it: their agents'
    // plain URL stays there, and the team's library is reached by its slug.
    const busy = new ConvexHttpClient(url as string);
    const { userId: busyId } = signIn(busy, "team-busy");
    await busy.mutation(api.mcp.ingest, { type: "Note", id: "mine/n", title: "Mine" });
    expect(await person(busy).mutation(api.team.accept, { code })).toBe(wsId);
    const theirs = await busy.query(api.workspaces.libraries, {});
    expect(theirs.map((l) => [l.current, l.default])).toEqual([
      [false, true],
      [true, false],
    ]);
    expect((await busy.mutation(api.mcp.list, {})).map((c) => c.id)).toEqual(["mine/n"]);
    const teamSlug = theirs[1]?.slug as string;
    expect((await busy.mutation(api.mcp.list, { library: teamSlug })).map((c) => c.id)).toContain(
      "team/hello",
    );

    // Three people fill three seats: a fourth waits for the admin to buy
    // one (stripe:updateSeats, which records it the way setSeats does).
    const late = new ConvexHttpClient(url as string);
    const { userId: lateId } = signIn(late, "team-late");
    await expect(person(late).mutation(api.team.accept, { code })).rejects.toThrow(/no free seat/);
    runDev("billing:setSeats", { workspaceId: wsId, seats: 4 });
    expect(await person(late).mutation(api.team.accept, { code })).toBe(wsId);
    expect((await owner.query(api.team.overview, {})).seats).toBe(4);
    await person(owner).mutation(api.team.removeMember, { userId: lateId });
    await person(owner).mutation(api.team.removeMember, { userId: busyId });

    // A new link retires the old one; removing the mate takes them off the workspace.
    const fresh = await person(owner).mutation(api.team.createInvite, {});
    expect(await mate.query(api.team.invite, { code })).toBeNull();
    expect(fresh).not.toBe(code);
    await person(owner).mutation(api.team.removeMember, { userId: mateId });
    // Removed from their only library, they get a new one of their own at once.
    const after = await mate.query(api.mcp.whoami, {});
    expect(after?.workspaceId).not.toBe(wsId);
    expect(after?.name).toBe("My library");
  },
  60_000,
);

run(
  "a member leaves a library and can't delete it; an admin deletes it; its owner can't leave",
  async () => {
    const owner = new ConvexHttpClient(url as string);
    signIn(owner, "lib-owner");
    const wsId = await owner.mutation(api.workspaces.ensure, {});
    runDev("dev:setPlan", { workspaceId: wsId, plan: "team" });
    const code = await person(owner).mutation(api.team.createInvite, {});
    const mate = new ConvexHttpClient(url as string);
    signIn(mate, "lib-mate");
    await person(mate).mutation(api.team.accept, { code });
    const helper = new ConvexHttpClient(url as string);
    const { userId: helperId } = signIn(helper, "lib-admin");
    await person(helper).mutation(api.team.accept, { code });

    // A member can't delete the library, but can leave it.
    await expect(person(mate).mutation(api.workspaces.deleteLibrary, { id: wsId })).rejects.toThrow(
      /only the library's owner or an admin can delete it/,
    );
    await person(mate).mutation(api.workspaces.leaveLibrary, { id: wsId });
    const ids = async (c: ConvexHttpClient) =>
      (await c.query(api.workspaces.libraries, {})).map((l) => l.id);
    expect(await ids(mate)).not.toContain(wsId);
    // Its owner can't leave it.
    await expect(person(owner).mutation(api.workspaces.leaveLibrary, { id: wsId })).rejects.toThrow(
      /you own this library/,
    );
    // An admin who isn't its owner deletes it, for everyone.
    runDev("dev:setMemberRole", { workspaceId: wsId, userId: helperId, role: "admin" });
    await person(helper).mutation(api.workspaces.deleteLibrary, { id: wsId });
    expect(await ids(owner)).not.toContain(wsId);
    expect(await ids(helper)).not.toContain(wsId);
  },
  60_000,
);

run(
  "a Team covers its owner's libraries: one bill, seats once, shared limits, and Free when it ends",
  async () => {
    const owner = new ConvexHttpClient(url as string);
    const { userId: ownerId } = signIn(owner, "cover-owner");
    const home = await owner.mutation(api.workspaces.ensure, {});
    // Individual first, so a second library can be made, with a concept in each.
    runDev("dev:setPlan", { workspaceId: home, plan: "individual" });
    const second = await person(owner).mutation(api.workspaces.createLibrary, { name: "Second" });
    await owner.mutation(api.mcp.ingest, { type: "Note", id: "n/home", title: "At home" });
    await owner.mutation(api.mcp.ingest, {
      library: second.slug,
      type: "Note",
      id: "n/second",
      title: "In the second",
    });

    // The home turns Team, as Stripe's webhook says it (billing.setStatus):
    // the owner's other library comes under it.
    runDev("billing:setStatus", { workspaceId: home, status: "active", plan: "team" });
    const shown = async () => (await owner.query(api.workspaces.me, {}))?.workspace;
    await person(owner).mutation(api.workspaces.switchLibrary, { id: second.id });
    let ws = await shown();
    expect(ws?.plan).toBe("team");
    expect(ws?.billedWith).toBe("My library");
    // Their limits are the Team's, together: two concepts of 15,000, and
    // each library's room is what the other leaves it.
    expect(ws?.usage).toMatchObject({ libraries: 2, concepts: 2, maxConcepts: 15_000 });
    const status = await owner.mutation(api.mcp.status, { library: second.slug });
    expect(status.max_concepts).toBe(14_999);
    // Credits are the home's.
    runDev("dev:setIndexUsage", { workspaceId: home, used: 100 });
    expect((await shown())?.indexCredits.used).toBe(100);
    // Its plan, seats, and pay-as-you-go change at the home.
    await expect(
      person(owner).action(api.stripe.createCheckoutSession, { plan: "individual" }),
    ).rejects.toThrow(/billed with My library/);
    await expect(person(owner).action(api.stripe.updateSeats, { seats: 5 })).rejects.toThrow(
      /billed with My library/,
    );
    await expect(
      person(owner).mutation(api.workspaces.setPayAsYouGo, { enabled: true }),
    ).rejects.toThrow(/billed with My library/);

    // A library made on the Team comes under it, with no plan to pick.
    const third = await person(owner).mutation(api.workspaces.createLibrary, { name: "Third" });
    ws = await shown();
    expect([ws?.id, ws?.plan, ws?.billedWith]).toEqual([third.id, "team", "My library"]);
    await person(owner).mutation(api.workspaces.switchLibrary, { id: home });
    ws = await shown();
    expect(ws?.billedWith).toBeNull();
    expect(ws?.covers).toEqual(["Second", "Third"]);

    // Seats count each person once, across the Team's libraries.
    const homeCode = await person(owner).mutation(api.team.createInvite, {});
    const mate = new ConvexHttpClient(url as string);
    const { userId: mateId } = signIn(mate, "cover-mate");
    await person(mate).mutation(api.team.accept, { code: homeCode });
    await person(owner).mutation(api.workspaces.switchLibrary, { id: second.id });
    const secondCode = await person(owner).mutation(api.team.createInvite, {});
    await person(mate).mutation(api.team.accept, { code: secondCode });
    const team = await owner.query(api.team.overview, {});
    expect([team.members.length, team.seatsUsed, team.seats, team.libraries]).toEqual([2, 2, 3, 3]);
    // The third seat goes to a third person; a fourth finds none, in any of them.
    const third3 = new ConvexHttpClient(url as string);
    signIn(third3, "cover-third");
    await person(third3).mutation(api.team.accept, { code: homeCode });
    const fourth = new ConvexHttpClient(url as string);
    const { userId: fourthId } = signIn(fourth, "cover-fourth");
    await expect(person(fourth).mutation(api.team.accept, { code: secondCode })).rejects.toThrow(
      /no free seat \(3 on its plan\)/,
    );

    // The month's writes are the Team's: used up at the home, they're used up here.
    runDev("dev:drainMonthly", { workspaceId: home, which: "writes" });
    await expect(
      owner.mutation(api.mcp.ingest, {
        library: second.slug,
        type: "Note",
        id: "n/more",
        title: "More",
      }),
    ).rejects.toThrow(/This library's Team has used its writes/);

    // The Team ends: its libraries go back to Free, with everything in them,
    // and their own month again.
    runDev("billing:setStatus", { workspaceId: home, status: "canceled", plan: "team" });
    // A Team's end is a paid plan's end too (grace.ts): the libraries past
    // Free's one pause on day 30, and the oldest of the two biggest stays.
    expect(runDevJson("dev:graceOf", { ownerId })?.keep).toBe(home);
    ws = await shown();
    expect([ws?.plan, ws?.billedWith, ws?.usage.libraries]).toEqual(["free", null, 1]);
    const ids = (rows: { id: string }[]) => rows.map((r) => r.id);
    expect(ids(await owner.mutation(api.mcp.list, { library: second.slug }))).toEqual(["n/second"]);
    await owner.mutation(api.mcp.update, {
      library: second.slug,
      id: "n/second",
      description: "Kept.",
    });

    // Only their owner uses them now: the teammates are paused, their places
    // kept. A teammate's agent is told why, by any way it names a library,
    // and a write makes no library of its own instead.
    const paused = /This library is paused for you: it's no longer on Team/;
    await expect(mate.mutation(api.mcp.list, {})).rejects.toThrow(paused);
    await expect(mate.mutation(api.mcp.list, { library: second.slug })).rejects.toThrow(paused);
    await expect(
      mate.mutation(api.mcp.ingest, { type: "Note", id: "n/mate", title: "Mine" }),
    ).rejects.toThrow(paused);
    // Their dashboard opens a library of their own, and says which are paused.
    const own = await person(mate).mutation(api.workspaces.ensure, {});
    expect([home, second.id]).not.toContain(own);
    const mateMe = await person(mate).query(api.workspaces.me, {});
    expect(mateMe?.workspace?.id).toBe(own);
    expect(mateMe?.paused.map((l) => l.id).sort()).toEqual([home, second.id].sort());
    expect(ids(await person(mate).query(api.workspaces.libraries, {}))).toEqual([own]);
    // A paused admin can't delete it.
    runDev("dev:setMemberRole", { workspaceId: home, userId: mateId, role: "admin" });
    await expect(person(mate).mutation(api.workspaces.deleteLibrary, { id: home })).rejects.toThrow(
      /only the library's owner or an admin can delete it/,
    );
    // Its owner sees them paused.
    await person(owner).mutation(api.workspaces.switchLibrary, { id: home });
    const kept = await owner.query(api.team.overview, {});
    expect(kept.members.filter((m) => m.paused).length).toBe(2);
    expect(kept.members.find((m) => m.owner)?.paused).toBe(false);
    // Team bought again brings back everyone in the libraries it covers, so
    // Checkout's seats start at all of them: four here, though this one has three.
    runDev("dev:addMember", { workspaceId: second.id, userId: fourthId });
    expect(runDevJson("billing:seatsContext", { userId: ownerId }).members).toBe(4);

    // Team again brings everyone back, with their roles.
    runDev("billing:setStatus", { workspaceId: home, status: "active", plan: "team" });
    expect(ids(await mate.mutation(api.mcp.list, { library: second.slug }))).toEqual(["n/second"]);
    expect(ids(await mate.mutation(api.mcp.list, {}))).toEqual(["n/home"]);
    expect((await person(mate).query(api.workspaces.me, {}))?.paused).toEqual([]);
    expect((await owner.query(api.team.overview, {})).members.some((m) => m.paused)).toBe(false);
  },
  120_000,
);
