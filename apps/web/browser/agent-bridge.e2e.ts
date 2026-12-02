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

test("the Library to a browser agent: its shelves, tabs, search and rows; a view, a tab and a search run at once", async ({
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
  // Two shelves: Concepts opens on them, each a row the agent can press.
  await app.open("/dashboard/concepts");
  await expect(screen.getByRole("link", /^ops\s*1 concept/)).toBeVisible({ timeout: 20_000 });
  const shelves = (await snapshot(browser)).map((c) => c.label ?? "");
  expect(shelves.some((l) => l.startsWith("ops 1 concept"))).toBe(true);
  expect(await act(browser, [{ ref: "Recent", action: "press" }])).toMatchObject({ ok: true });
  await expect(browser).toHaveURL(/view=recent/, { timeout: 20_000 });
  await expect(screen.getByRole("button", /^How we deploy/)).toBeVisible({ timeout: 20_000 });

  const page = await snapshot(browser);
  const labels = page.map((c) => c.label);
  for (const tab of ["Needs you 0", "Concepts 2", "Files 0", "History"]) {
    expect(labels, `the ${tab} tab`).toContain(tab);
  }
  expect(page.find((c) => c.label === "Search or ask Libro")).toMatchObject({ component: "input" });
  const rows = page.filter((c) => c.component === "collapsible").map((c) => c.label ?? "");
  expect(rows.some((r) => r.startsWith("How we deploy"))).toBe(true);
  expect(rows.some((r) => r.startsWith("Sessions last a week"))).toBe(true);
  // What only a person may do says so before the agent tries.
  expect(page.find((c) => c.label === "Add")?.confirm).toBeUndefined();

  expect(await act(browser, [{ ref: "Files 0", action: "press" }])).toMatchObject({ ok: true });
  await expect(screen.getByRole("textbox", "Search files")).toBeVisible({ timeout: 10_000 });
  // A tab is a link: its panel's search is on the page once it has opened.
  expect(await act(browser, [{ ref: "Concepts 2", action: "press" }])).toMatchObject({ ok: true });
  await expect(screen.getByRole("textbox", "Search or ask Libro")).toBeVisible({ timeout: 10_000 });
  expect(
    await act(browser, [{ ref: "Search or ask Libro", action: "setValue", args: ["deploy"] }]),
  ).toMatchObject({ ok: true });
  await expect(screen.getByText("How we deploy")).toBeVisible({ timeout: 10_000 });
  await expect(screen.getByText("Sessions last a week")).toBeHidden();
  // Nothing here asked the person.
  await expect(screen.getByRole("alertdialog")).toBeHidden();
});

test("a write waits for the person's Allow, which the agent can't give, and Undo puts it back", async ({
  app,
  screen,
  browser,
}) => {
  await withWebMCP(browser);
  await signIn(browser, "bridge-settings", "team");
  await app.open("/dashboard/settings");
  await expect(screen.getByRole("heading", "Settings")).toBeVisible({ timeout: 20_000 });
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
  await expect(screen.getByRole("heading", "Settings")).toBeVisible({ timeout: 20_000 });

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
  await app.open("/dashboard/review");
  // The question waits for an agent: one line, which opens to its row.
  const waiting = screen.getByRole("button", /^1 waiting for (your|an) agent/);
  await expect(waiting).toBeVisible({ timeout: 20_000 });
  await waiting.tap();
  await expect(screen.getByText(/rollback runbook/).first()).toBeVisible({ timeout: 20_000 });
  const dismiss = act(browser, [{ ref: "Dismiss", action: "press" }]);
  await expect(
    screen.getByText("Your agent wants to dismiss this item from Needs you"),
  ).toBeVisible({ timeout: 10_000 });
  await screen.getByRole("button", "Don't allow").tap();
  expect((await dismiss).ok).toBe(false);
  await app.open("/dashboard/review");
  await expect(screen.getByRole("button", /^1 waiting for (your|an) agent/)).toBeVisible({
    timeout: 20_000,
  });
});
