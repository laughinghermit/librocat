/**
 * The dashboard's page tools (src/lib/agent-bridge.ts, docs/cloud.md "The
 * dashboard's page tools"): what a browser agent reads through WebMCP, what
 * it may do at once, what waits for the person's Allow, and what it's
 * refused. Chromium has no WebMCP, so the test stands in for the browser:
 * an init script gives the page a `document.modelContext` that keeps the
 * tools the page registers, and the test calls them as a browser agent
 * would. Nothing in the app is exposed for the test.
 */

import type { Browser } from "@e2e-dev/web";
import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { askUnanswered, seedConcepts, signIn } from "./support.ts";

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
type Component = { ref: string; component: string; label?: string; confirm?: string };
type ActResult = { ok: boolean; error?: { message: string } };
type Tools = Record<string, { execute: (input: unknown) => unknown }>;

/** A browser that offers WebMCP, keeping what the page registers. */
async function withWebMCP(browser: Browser) {
  await browser.addInitScript(() => {
    const tools: Record<string, unknown> = {};
    Object.assign(window, { __webmcp: tools });
    Object.assign(document, {
      modelContext: {
        registerTool: async (tool: { name: string }) => {
          tools[tool.name] = tool;
        },
      },
    });
  });
}

/** A call to one of the page's tools, as the browser's agent makes it. */
function call(browser: Browser, name: string, input: Json = {}): Promise<Json> {
  return browser.evaluate(
    async ({ name, input }) => {
      const tools = (window as unknown as { __webmcp: Tools }).__webmcp;
      // The tools register once the dashboard has loaded.
      for (let i = 0; i < 100 && !tools[name]; i++) await new Promise((r) => setTimeout(r, 100));
      return JSON.parse(JSON.stringify(await tools[name].execute(input)));
    },
    { name, input },
  );
}

const snapshot = async (browser: Browser) =>
  (await call(browser, "snapshot")) as unknown as Component[];
const act = async (browser: Browser, steps: Json) =>
  (await call(browser, "act", { steps })) as unknown as ActResult;

test("the explorer to a browser agent: its tree, rows and search; a root, a folder, a sort and a search run at once, a question asks", async ({
  app,
  screen,
  browser,
}) => {
  await withWebMCP(browser);
  const who = await signIn(browser, "bridge-library", "team");
  await seedConcepts(who, [
    { type: "Note", id: "ops/deploy", title: "How we deploy", description: "Push to main." },
    {
      type: "Decision",
      id: "auth/sessions",
      title: "Sessions last a week",
      description: "Cookies.",
    },
  ]);
  await app.open("/dashboard/concepts");
  await expect(screen.getByRole("link", "ops, folder, 1 concept").first()).toBeVisible({
    timeout: 20_000,
  });
  // The tree's roots and the folders are links the agent reads by name, counts included.
  const page = await snapshot(browser);
  const labels = page.map((c) => c.label ?? "");
  for (const root of ["Needs you, 0 items", "Concepts, 2 concepts", "Files, 0 files", "History"]) {
    expect(labels, `the ${root} root`).toContain(root);
  }
  expect(labels).toContain("ops, folder, 1 concept");
  // The rows' right-click menu has a name (it is one menu, its rows the triggers).
  expect(labels).toContain("Row menu");
  // The header's search: the field and Ask Libro beside it (pressing it changes nothing).
  expect(page.find((c) => c.label === "Search")).toBeDefined();
  expect(page.find((c) => c.label === "Ask Libro")?.confirm).toBeUndefined();
  // Reading and moving around ask nothing; what changes something says so before the agent tries.
  expect(page.find((c) => c.label === "ops, folder, 1 concept")?.confirm).toBeUndefined();

  expect(await act(browser, [{ ref: "Files, 0 files", action: "press" }])).toMatchObject({
    ok: true,
  });
  await expect(browser).toHaveURL(/\/dashboard\/files$/, { timeout: 20_000 });
  expect(await act(browser, [{ ref: "Concepts, 2 concepts", action: "press" }])).toMatchObject({
    ok: true,
  });
  await expect(browser).toHaveURL(/\/dashboard\/concepts$/, { timeout: 20_000 });
  // A column's heading orders the list.
  expect(await act(browser, [{ ref: "Name", action: "press" }])).toMatchObject({ ok: true });
  await expect(browser).toHaveURL(/sort=name/, { timeout: 20_000 });
  // The search: the agent fills the field and submits it, the Enter it can't press. Free.
  expect(
    await act(browser, [
      { ref: "Search", action: "setValue", args: ["deploy"] },
      { ref: "search-bar", action: "submit" },
    ]),
  ).toMatchObject({ ok: true });
  await expect(browser).toHaveURL(/\/dashboard\/search\?q=deploy$/, { timeout: 20_000 });
  // In Libro's mode the same submit spends a credit: filling is free, the submit asks.
  expect(
    await act(browser, [
      { ref: "Ask Libro", action: "press" },
      { ref: "Search", action: "setValue", args: ["how do we deploy"] },
    ]),
  ).toMatchObject({ ok: true });
  expect((await snapshot(browser)).find((c) => c.component === "search-bar")?.confirm).toBe(
    "Asks the person first: Ask Libro this question (one credit).",
  );
  const question = act(browser, [{ ref: "search-bar", action: "submit" }]);
  await expect(
    screen.getByText("Your agent wants to ask Libro this question (one credit)"),
  ).toBeVisible({ timeout: 10_000 });
  await screen.getByRole("button", "Don't allow").tap();
  expect((await question).ok).toBe(false);
  await expect(browser).not.toHaveURL(/ask=1/);
  // A search's results carry "Ask Libro this", which spends a credit: the person is asked first.
  await app.open("/dashboard/search?q=deploy");
  await expect(screen.getByRole("link", "How we deploy")).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("link", "Sessions last a week")).toBeHidden();
  expect((await snapshot(browser)).find((c) => c.label === "Ask Libro this")?.confirm).toBe(
    "Asks the person first: Ask Libro this question (one credit).",
  );
  const asked = act(browser, [{ ref: "Ask Libro this", action: "press" }]);
  await expect(
    screen.getByText("Your agent wants to ask Libro this question (one credit)"),
  ).toBeVisible({
    timeout: 10_000,
  });
  await screen.getByRole("button", "Don't allow").tap();
  expect((await asked).ok).toBe(false);
  await expect(browser).not.toHaveURL(/ask=1/);
});

test("a write waits for the person's Allow, which the agent can't give, and Undo puts it back", async ({
  app,
  screen,
  browser,
}) => {
  await withWebMCP(browser);
  await signIn(browser, "bridge-settings", "team");
  await app.open("/dashboard/settings");
  await expect(screen.getByRole("navigation", "Settings")).toBeVisible({ timeout: 20_000 });
  const approvals = screen.getByRole("switch", "Approve changes");
  await expect(approvals).toHaveAttribute("aria-checked", "false");
  const turnOn = [{ ref: "Approve changes", action: "setChecked", args: [true] }];

  // Asked, and the person says no: nothing changes.
  const declined = act(browser, turnOn);
  await expect(screen.getByRole("alertdialog")).toBeVisible({ timeout: 10_000 });
  await expect(
    screen.getByText("Your agent wants to turn Approve changes on or off"),
  ).toBeVisible();
  // The question is the person's: the agent doesn't see it, or its Allow.
  expect(JSON.stringify(await snapshot(browser))).not.toContain("Allow");
  await app.screenshot("agent-asks");
  await screen.getByRole("button", "Don't allow").tap();
  const no = await declined;
  expect(no.ok).toBe(false);
  expect(no.error?.message).toMatch(/said no/);
  await expect(approvals).toHaveAttribute("aria-checked", "false");

  // Asked again (nothing is remembered), and allowed: it changes, with Undo.
  const allowed = act(browser, turnOn);
  await screen.getByRole("button", "Allow").tap();
  expect(await allowed).toMatchObject({ ok: true });
  await expect(approvals).toHaveAttribute("aria-checked", "true", { timeout: 10_000 });
  await expect(screen.getByText("Changed by your agent").first()).toBeVisible({ timeout: 10_000 });
  await app.screenshot("agent-undo");
  await screen.getByRole("button", "Undo").tap();
  await expect(approvals).toHaveAttribute("aria-checked", "false", { timeout: 10_000 });
  await expect(screen.getByRole("alertdialog")).toBeHidden();
});

test("deleting a library asks the person, and its own dialog stays the person's", async ({
  app,
  screen,
  browser,
}) => {
  await withWebMCP(browser);
  await signIn(browser, "bridge-person", "team");
  await app.open("/dashboard/settings");
  await expect(screen.getByRole("navigation", "Settings")).toBeVisible({ timeout: 20_000 });

  const page = await snapshot(browser);
  expect(page.find((c) => c.label === "Delete library")?.confirm).toBe(
    "Asks the person first: Delete this library.",
  );
  // Not allowed: nothing opens.
  const declined = act(browser, [{ ref: "Delete library", action: "press" }]);
  await expect(screen.getByText("Your agent wants to delete this library")).toBeVisible({
    timeout: 10_000,
  });
  await screen.getByRole("button", "Don't allow").tap();
  expect((await declined).ok).toBe(false);
  await expect(screen.getByRole("alertdialog")).toBeHidden();

  // Allowed: the library's own dialog opens, and only the person sees it.
  const allowed = act(browser, [{ ref: "Delete library", action: "press" }]);
  await screen.getByRole("button", "Allow").tap();
  expect(await allowed).toMatchObject({ ok: true });
  await expect(screen.getByRole("button", "Delete the library")).toBeVisible({ timeout: 10_000 });
  expect(JSON.stringify(await snapshot(browser))).not.toContain("Delete the library");
  const press = await act(browser, [{ ref: "Delete the library", action: "press" }]);
  expect(press.ok).toBe(false);
  await screen.getByRole("button", "Cancel").tap();
  await app.open("/dashboard/settings");
  await expect(screen.getByRole("textbox", "Library name")).toHaveValue("My library", {
    timeout: 20_000,
  });
});

test("a decision in Needs you waits for the person: refused, the item stays", async ({
  app,
  screen,
  browser,
}) => {
  await withWebMCP(browser);
  const who = await signIn(browser, "bridge-needs", "team");
  await askUnanswered(who, "rollback runbook");
  await app.open("/dashboard/needs");
  // The question waits for an agent, last in Needs you's one list, with a Dismiss on its row.
  await expect(screen.getByText(/rollback runbook/).first()).toBeVisible({ timeout: 20_000 });
  // By its ref: the row's own link reads "… Dismiss" too, and a name two components share is refused.
  const button = (await snapshot(browser)).find(
    (c) => c.component === "button" && c.label === "Dismiss",
  );
  expect(button, "the row's Dismiss").toBeDefined();
  const dismiss = act(browser, [{ ref: button?.ref ?? "", action: "press" }]);
  await expect(
    screen.getByText("Your agent wants to dismiss this item from Needs you"),
  ).toBeVisible({ timeout: 10_000 });
  await screen.getByRole("button", "Don't allow").tap();
  expect((await dismiss).ok).toBe(false);
  await app.open("/dashboard/needs");
  await expect(screen.getByText(/rollback runbook/).first()).toBeVisible({ timeout: 20_000 });
});
