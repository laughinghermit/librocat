/**
 * Tabs opened before a deploy: a browser tab stays on the site deployment it
 * loaded, and that site's server keeps calling the one shared backend with
 * the arguments it knew (AGENTS.md, "Before you change anything"). These are
 * the calls the sites deployed before 2026-12-01 and 2026-12-03 still make,
 * each expected to succeed against the current backend; remove a case with
 * its shim.
 *
 * Opt-in, like dashboard.e2e.test.ts (`pnpm run e2e` runs it):
 *   LIBROCAT_E2E_CONVEX_URL=http://127.0.0.1:3210 pnpm test
 */

import { ConvexHttpClient } from "convex/browser";
import { expect, test } from "vitest";
import { api } from "../convex/_generated/api";
import { runDev } from "./e2e-dev";

const url = process.env.LIBROCAT_E2E_CONVEX_URL;
const run = url ? test : test.skip;

/** A fresh fixture user, signed in the way an approved agent is (dev:issueTestAccessToken). */
function agentToken(label: string): string {
  return runDev("dev:issueTestAccessToken", { email: `e2e-${label}-${Date.now()}@example.com` })
    .token;
}

run("the calls of sites deployed before 2026-12-03 still succeed", async () => {
  const client = new ConvexHttpClient(url as string);
  client.setAuth(agentToken("compat"));
  await client.mutation(api.workspaces.ensure, {});
  await client.mutation(api.mcp.ingest, { type: "Note", id: "notes/compat", title: "Old tabs" });

  // The Library before the three tabs (the error the owner saw).
  const old = await client.mutation(api.dashboard.library, {
    cursor: null,
    needs: true,
    order: "newest",
    review: false,
  });
  expect(old.concepts.map((c) => c.id)).toContain("notes/compat");
  expect(old.needs).toEqual({ count: 0, capped: false, items: [] });

  // The Library of the six screens: `review` only.
  const six = await client.mutation(api.dashboard.library, { cursor: null, review: true });
  expect(six.concepts.map((c) => c.id)).toContain("notes/compat");
  expect(six).not.toHaveProperty("needs");

  // The old Home screen.
  const home = await client.mutation(api.home.home, {});
  expect(home.role).toBe("admin");
  expect(home.members).toHaveLength(1);
  expect(home.week.added).toBe(1);
  expect(home.needs).toEqual({ changes: 0, shelf: 0, stale: 0, capped: false });

  // The map of folders (removed from the dashboard 2026-12-02): a tab still on it reads it.
  const map = await client.mutation(api.explorer.map, {});
  expect(Array.isArray(map.nodes)).toBe(true);

  // A folder read as one page (removed from the dashboard 2026-12-02): `bodies` is still taken.
  const read = await client.mutation(api.explorer.folder, {
    path: "notes",
    order: "name",
    cursor: null,
    bodies: true,
    limit: 20,
  });
  expect(read.files.map((f) => f.id)).toContain("notes/compat");

  // A folder with what waits first (`waiting`, no longer sent since 2026-12-03, A to Z) and no
  // order (newest, the default kept for those tabs); the files without one (the same).
  const waiting = await client.mutation(api.explorer.folder, {
    path: "notes",
    cursor: null,
    waiting: true,
  });
  expect(waiting.files.map((f) => f.id)).toContain("notes/compat");
  const files = await client.mutation(api.explorer.files, { cursor: null, limit: 5 });
  expect(Array.isArray(files.files)).toBe(true);

  // History's day read as one day (by year, month, week and day since 2026-12-02): `day` is still
  // taken, and the new read by span finds the same change, with its years for the tree.
  const today = new Date().toISOString().slice(0, 10);
  const day = await client.mutation(api.explorer.history, { day: today, offset: 0 });
  expect(day.rows.map((r) => r.id)).toContain("notes/compat");
  const span = await client.mutation(api.explorer.history, { from: today, to: today, offset: 0 });
  expect(span.rows.map((r) => r.id)).toContain("notes/compat");
  // History's whole timeline, flat (a folder of periods since 2026-12-03: historyFolder), and a
  // year flat: still answered for tabs opened before.
  const flat = await client.mutation(api.explorer.history, { offset: 0 });
  expect(flat.rows.map((r) => r.id)).toContain("notes/compat");
  const year = today.slice(0, 4);
  const yearFlat = await client.mutation(api.explorer.history, {
    from: `${year}-01-01`,
    to: `${year}-12-31`,
    offset: 0,
  });
  expect(yearFlat.rows.map((r) => r.id)).toContain("notes/compat");
  const folder = await client.mutation(api.explorer.historyFolder, { offset: 0 });
  expect(folder.periods?.keys).toContain(year);
  const all = await client.mutation(api.explorer.history, { offset: 0 });
  expect("periods" in all && all.periods).toEqual({ unit: "year", keys: [today.slice(0, 4)] });
  const days = await client.mutation(api.explorer.historyPeriods, {
    unit: "day",
    of: today.slice(0, 7),
    offset: 0,
  });
  expect(days.keys).toEqual([today]);

  // Kept for tabs opened before 2026-12-03: a version read on its own, and the tree with what
  // each library had open (a cookie, no longer read).
  const version = await client.mutation(api.dashboard.revision, {
    id: "notes/compat",
    revision: "1",
  });
  expect(version?.snapshot).toMatchObject({ revision: "1", cid: "notes/compat" });
  const tree = await client.mutation(api.explorer.tree, { open: { any: ["concepts"] } });
  expect(tree).toBeTruthy();
});
