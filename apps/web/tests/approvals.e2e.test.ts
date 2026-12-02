/**
 * Change requests (convex/changes.ts): with "Approve changes" on, an
 * agent's write waits for an Admin, isn't searchable until approved, and
 * lands as its agent's revision with the Admin as approver. A concept that
 * moved on marks the older request out of date; agents can't decide, and
 * Editors can't approve unless the library lets them (never their own); a
 * rejection's reason reaches the agent in `review_shelf`'s `your_requests`.
 * Related writes go in one request, decided together; one sent back with a
 * note returns to waiting when its agent writes again. Off again, writes go
 * straight in.
 *
 * Opt-in: a running stack (docs/cloud.md §Local development) whose
 * deployment has LIBROCAT_E2E=1, as tests/dashboard.e2e.test.ts:
 *   LIBROCAT_E2E_CONVEX_URL=<the deployment's URL> pnpm test approvals
 */

import { ConvexHttpClient } from "convex/browser";
import { expect, test } from "vitest";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { ADMINS_DECIDE, CONFLICT, DECIDE_ON_DASHBOARD, SET_TERM_HELD } from "../convex/changes";
import { runDev } from "./e2e-dev";

const url = process.env.LIBROCAT_E2E_CONVEX_URL;
const run = url ? test : test.skip;

/** A fixture user: their agent's client, and their own (the dashboard's, `person`). */
function signIn(label: string) {
  // A reserved domain: the notice to Admins is skipped, not sent (email.ts).
  const email = `e2e-${label}-${Date.now()}@librocat.test`;
  const agentFixture = runDev("dev:issueTestAccessToken", { email });
  const agent = new ConvexHttpClient(url as string);
  agent.setAuth(agentFixture.token);
  const person = new ConvexHttpClient(url as string);
  person.setAuth(runDev("dev:issueTestAccessToken", { email, person: true }).token);
  return {
    agent,
    person,
    email,
    userId: agentFixture.userId as string,
    workspaceId: agentFixture.workspaceId as Id<"workspaces">,
  };
}

run(
  "Approve changes: held writes, an Admin's approval, conflicts, refusals, and a rejection's reason",
  async () => {
    // A Team library (so an Editor isn't paused in it), its Admin, and an Editor.
    const admin = signIn("approve-admin");
    runDev("dev:setPlan", { workspaceId: admin.workspaceId, plan: "team" });
    const slug = (await admin.person.query(api.workspaces.me, {}))?.workspace?.slug as string;
    const editor = signIn("approve-editor");
    runDev("dev:addMember", { workspaceId: admin.workspaceId, userId: editor.userId });
    await editor.person.mutation(api.workspaces.switchLibrary, { id: admin.workspaceId });
    const library = { library: slug };

    // Only an Admin, in person, flips the switch.
    await expect(
      editor.person.mutation(api.changes.setApprovals, { enabled: true }),
    ).rejects.toThrow(/Only an admin/);
    await expect(admin.agent.mutation(api.changes.setApprovals, { enabled: true })).rejects.toThrow(
      /an agent can't/,
    );
    await admin.person.mutation(api.changes.setApprovals, { enabled: true });
    expect((await admin.person.query(api.workspaces.me, {}))?.workspace?.approvals).toBe(true);

    // 2. The Editor's agent writes: held, unsearchable, unreadable.
    const held = (await editor.agent.mutation(api.mcp.ingest, {
      ...library,
      type: "Note",
      id: "ops/deploy-freeze",
      title: "Deploy freeze",
      description: "No deploys on Fridays after noon.",
      tags: ["ops"],
      body: "No deploys on Fridays after noon.\n\nAsk the on-call first.",
    })) as { id: string; proposed?: boolean; request?: Id<"proposals">; url?: string };
    expect(held).toMatchObject({ id: "ops/deploy-freeze", proposed: true });
    // The request's own page, under Needs you (the old /dashboard/libro/<id> still lands on it).
    expect(held.url).toMatch(/\/dashboard\/needs\/approve\//);
    const request = held.request as Id<"proposals">;
    const find = async () =>
      (await editor.agent.mutation(api.mcp.searchWords, { ...library, query: "deploy freeze" }))
        .map((h) => h.id)
        .includes("ops/deploy-freeze");
    expect(await find()).toBe(false);
    expect(
      await editor.agent.mutation(api.mcp.get, { ...library, id: "ops/deploy-freeze" }),
    ).toBeNull();
    // Mistakes are heard when proposing.
    await expect(
      editor.agent.mutation(api.mcp.update, { ...library, id: "ops/nothing-here", title: "x" }),
    ).rejects.toThrow(/not found/);
    // set_term is refused; a kept source is not held.
    await expect(
      editor.agent.mutation(api.mcp.setTerm, { ...library, tag: "ops", term: { use_for: ["op"] } }),
    ).rejects.toThrow(SET_TERM_HELD.slice(0, 40));

    // The change's page: its fields, and who may decide.
    const page = await admin.person.query(api.changes.view, { id: request });
    expect(page).toMatchObject({ kind: "add", status: "waiting", canDecide: true, conflict: null });
    expect(page?.person).toBe(editor.email);
    expect((await editor.person.query(api.changes.view, { id: request }))?.canDecide).toBe(false);

    // 3. The Admin approves: searchable, written by the Editor's agent, approved by the Admin.
    await admin.person.mutation(api.libro.decide, { id: request, decision: "approve" });
    expect(await find()).toBe(true);
    const history = await editor.agent.mutation(api.mcp.history, {
      ...library,
      id: "ops/deploy-freeze",
    });
    // Emails are an Admin's to read (home.ts teamForAgent): the Editor's agent reads a name.
    expect(history.revisions[0]).toMatchObject({
      kind: "create",
      by: "agent",
      client: "librocat e2e",
    });
    expect(history.revisions[0]?.approved_by).not.toContain("@");
    const adminsView = await admin.agent.mutation(api.mcp.history, {
      ...library,
      id: "ops/deploy-freeze",
    });
    expect(adminsView.revisions[0]?.approved_by).toBe(admin.email);

    // 4. A conflict: the Editor proposes an edit; the Admin's own agent's edit is approved first.
    const first = (await editor.agent.mutation(api.mcp.update, {
      ...library,
      id: "ops/deploy-freeze",
      body: "No deploys on Fridays at all.",
    })) as { request: Id<"proposals"> };
    const second = (await admin.agent.mutation(api.mcp.update, {
      ...library,
      id: "ops/deploy-freeze",
      title: "Deploy freeze on Fridays",
    })) as { request: Id<"proposals"> };
    await admin.person.mutation(api.libro.decide, { id: second.request, decision: "approve" });
    expect((await admin.person.query(api.changes.view, { id: first.request }))?.conflict).toBe(
      CONFLICT.changed,
    );
    // Approving it marks it out of date, applying nothing.
    expect(
      await admin.person.mutation(api.libro.decide, { id: first.request, decision: "approve" }),
    ).toMatchObject({ status: "out_of_date", conflict: CONFLICT.changed });

    // 5. The agent can't decide; the Editor can't approve.
    await expect(
      editor.agent.mutation(api.mcp.decide, { ...library, id: first.request, decision: "approve" }),
    ).rejects.toThrow(DECIDE_ON_DASHBOARD.slice(0, 40));
    await expect(
      editor.person.mutation(api.libro.decide, { id: first.request, decision: "approve" }),
    ).rejects.toThrow(ADMINS_DECIDE.slice(0, 30));

    // 6. The Admin rejects it with a reason; the agent reads it.
    await admin.person.mutation(api.libro.decide, {
      id: first.request,
      decision: "dismiss",
      note: "Fridays are fine before noon.",
    });
    const shelf = (await editor.agent.mutation(api.mcp.shelf, library)) as unknown as {
      your_requests: { request: string; state: string; note?: string }[];
    };
    expect(shelf.your_requests.find((r) => r.request === first.request)).toMatchObject({
      state: "rejected",
      note: "Fridays are fine before noon.",
    });

    // One open request per person per concept, and its proposer may withdraw it.
    const a = (await editor.agent.mutation(api.mcp.update, {
      ...library,
      id: "ops/deploy-freeze",
      tags: ["ops", "deploys"],
    })) as { request: string };
    const b = (await editor.agent.mutation(api.mcp.remove, {
      ...library,
      id: "ops/deploy-freeze",
    })) as { request: string; replaced?: string };
    expect(b.request).toBe(a.request);
    expect(b.replaced).toBeTruthy();
    await editor.person.mutation(api.libro.decide, {
      id: b.request as Id<"proposals">,
      decision: "dismiss",
    });
    expect(
      (await editor.agent.mutation(api.mcp.shelf, library)).your_requests?.find(
        (r: { request: string }) => r.request === b.request,
      )?.state,
    ).toBe("withdrawn");

    // One request, several changes: the agent's title and message, decided together.
    const opened = (await editor.agent.mutation(api.mcp.ingest, {
      ...library,
      type: "Note",
      id: "ops/rollback",
      title: "Rollback",
      body: "Roll back with the previous image tag.",
      request: { title: "Document deploys", message: "From Friday's incident." },
    })) as { request_id: string };
    await editor.agent.mutation(api.mcp.update, {
      ...library,
      id: "ops/deploy-freeze",
      body: "No deploys on Fridays after noon. See [rollback](rollback.md).",
      request_id: opened.request_id,
    });
    const full = await admin.person.query(api.changes.request, { id: opened.request_id });
    expect(full).toMatchObject({
      title: "Document deploys",
      message: "From Friday's incident.",
      state: "waiting",
      can_approve: true,
    });
    expect(full?.changes).toHaveLength(2);
    // Sent back with a note: back with its agent, then waiting again once it writes.
    await admin.person.mutation(api.changes.decide, {
      id: opened.request_id,
      decision: "send_back",
      note: "Say which tag.",
    });
    const back = (await editor.agent.mutation(api.mcp.shelf, library)).your_requests?.find(
      (r: { request: string }) => r.request === opened.request_id,
    );
    expect(back).toMatchObject({ state: "changes_requested", note: "Say which tag." });
    await editor.agent.mutation(api.mcp.ingest, {
      ...library,
      type: "Note",
      id: "ops/rollback",
      title: "Rollback",
      body: "Roll back to the previous image tag (`deploy:prev`).",
      request_id: opened.request_id,
    });
    expect((await admin.person.query(api.changes.request, { id: opened.request_id }))?.state).toBe(
      "waiting",
    );
    expect(
      await admin.person.mutation(api.changes.decide, {
        id: opened.request_id,
        decision: "approve",
      }),
    ).toEqual({ status: "approved" });
    expect(await find()).toBe(true);

    // 7. Off again: writes go straight in.
    await admin.person.mutation(api.changes.setApprovals, { enabled: false });
    const direct = await editor.agent.mutation(api.mcp.ingest, {
      ...library,
      type: "Note",
      id: "ops/on-call",
      title: "On-call rota",
      body: "The rota lives in PagerDuty.",
    });
    expect(direct).not.toHaveProperty("proposed");
    expect(
      (await editor.agent.mutation(api.mcp.searchWords, { ...library, query: "on-call rota" })).map(
        (h) => h.id,
      ),
    ).toContain("ops/on-call");
  },
);
