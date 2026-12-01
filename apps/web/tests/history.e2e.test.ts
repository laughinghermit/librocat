/**
 * The audit trail (model.ts history, revisionView, libraryHistory): two
 * people's agents write one concept, and its history says who wrote each
 * version and what it changed, to an agent (`get_concept`) and to the
 * dashboard (a concept's History, one version opened, the Library's
 * History tab). Emails only for an Admin.
 *
 * Opt-in: a running stack (docs/cloud.md §Local development) whose
 * deployment has LIBROCAT_E2E=1, as tests/approvals.e2e.test.ts:
 *   LIBROCAT_E2E_CONVEX_URL=<the deployment's URL> pnpm test history
 */

import { spawnSync } from "node:child_process";
import { ConvexHttpClient } from "convex/browser";
import { expect, test } from "vitest";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";

const url = process.env.LIBROCAT_E2E_CONVEX_URL;
const run = url ? test : test.skip;
const cliCwd = process.env.LIBROCAT_E2E_CLI_CWD || new URL("..", import.meta.url).pathname;

// biome-ignore lint/suspicious/noExplicitAny: fixture JSON from the CLI
function runDev(fn: string, args: Record<string, unknown>): any {
  const r = spawnSync("node_modules/.bin/convex", ["run", fn, JSON.stringify(args)], {
    cwd: cliCwd,
    env: { ...process.env, CONVEX_AGENT_MODE: "anonymous" },
    encoding: "utf8",
  });
  expect(r.status).toBe(0);
  return r.stdout.trim() ? JSON.parse(r.stdout) : null;
}

function signIn(label: string) {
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
  "history: who changed what, with each version's changes",
  async () => {
    const admin = signIn("history-admin");
    runDev("dev:setPlan", { workspaceId: admin.workspaceId, plan: "team" });
    const slug = (await admin.person.query(api.workspaces.me, {}))?.workspace?.slug as string;
    const editor = signIn("history-editor");
    runDev("dev:addMember", { workspaceId: admin.workspaceId, userId: editor.userId });
    await editor.person.mutation(api.workspaces.switchLibrary, { id: admin.workspaceId });
    const library = { library: slug };
    const id = "ops/history-trail";

    // The Admin's agent writes it; the Editor's agent changes the body and tags; the Admin's renames.
    await admin.agent.mutation(api.mcp.ingest, {
      ...library,
      type: "Note",
      id,
      title: "Deploy windows",
      description: "When deploys may go out.",
      tags: ["ops"],
      body: "Deploy on weekdays.\nAsk the on-call first.",
    });
    await editor.agent.mutation(api.mcp.update, {
      ...library,
      id,
      body: "Deploy on weekdays before 4 pm.\nAsk the on-call first.",
      tags: ["ops", "deploys"],
    });
    await admin.agent.mutation(api.mcp.update, { ...library, id, new_id: `${id}-2` });
    const moved = `${id}-2`;

    // An agent's `get_concept` with `history: true`: newest first, who and what.
    const asAdmin = (await admin.agent.mutation(api.mcp.get, {
      ...library,
      id: moved,
      history: true,
    })) as {
      history: {
        revision: string;
        kind: string;
        person: string | null;
        changed: { summary: string; fields: string[]; lines?: { added: number; removed: number } };
      }[];
    };
    const [renamed, edited, created] = asAdmin.history;
    expect(renamed).toMatchObject({ kind: "rename", person: admin.email });
    expect(renamed?.changed).toMatchObject({ fields: ["id"] });
    expect(renamed?.changed.summary).toBe(`renamed it from ${id} to ${moved}`);
    expect(edited).toMatchObject({ kind: "update", person: editor.email });
    expect(edited?.changed).toEqual({
      summary: "updated the body and tags",
      fields: ["tags", "body"],
      lines: { added: 1, removed: 1 },
    });
    expect(created?.changed.summary).toBe("created this concept");
    // The Editor's agent reads no emails.
    const asEditor = (await editor.agent.mutation(api.mcp.get, {
      ...library,
      id: moved,
      history: true,
    })) as { history: { person: string | null }[] };
    for (const r of asEditor.history) expect(r.person ?? "").not.toContain("@");

    // One revision: its fields from and to, and the body as a unified diff.
    const one = await editor.agent.mutation(api.mcp.history, {
      ...library,
      id: moved,
      revision: edited?.revision as string,
    });
    expect(one.snapshot?.changed).toMatchObject({
      values: { tags: { from: ["ops"], to: ["ops", "deploys"] } },
      diff: "@@ -1,2 +1,2 @@\n-Deploy on weekdays.\n+Deploy on weekdays before 4 pm.\n Ask the on-call first.",
    });

    // The dashboard: the concept's History, one version opened, and the Library's History tab.
    const page = await admin.person.mutation(api.dashboard.concept, { id: moved });
    expect(page.history?.revisions.map((r) => r.changed.summary)).toEqual([
      `renamed it from ${id} to ${moved}`,
      "updated the body and tags",
      "created this concept",
    ]);
    const opened = await editor.person.mutation(api.dashboard.revision, {
      id: moved,
      revision: edited?.revision as string,
    });
    expect(opened?.summary).toBe("updated the body and tags");
    expect(opened?.changes.body?.filter((l) => l.op !== "same")).toEqual([
      { op: "remove", text: "Deploy on weekdays." },
      { op: "add", text: "Deploy on weekdays before 4 pm." },
    ]);
    const tab = await admin.person.mutation(api.dashboard.history, {});
    const ours = tab.rows.filter((r) => r.id === moved);
    expect(ours.map((r) => r.kind)).toEqual(["rename", "update", "create"]);
    expect(ours[1]?.person).toBe(editor.email);
  },
  120_000,
);
