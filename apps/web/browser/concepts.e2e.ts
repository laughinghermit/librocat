/**
 * Concepts in the explorer: folders at any depth, a folder's list and its
 * columns' order, a concept opened alone and the way back to its page, a
 * row's menu, the search in the top bar, and Ask Libro.
 */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { fitted, openRoot, seedConcepts, signIn } from "./support.ts";

test("folders at any depth: the tree opens a branch, a folder lists folders then files, and a concept opens alone", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "concepts-folders", "individual");
  await seedConcepts(who, [
    { type: "Note", id: "deploys/release", title: "Release process", body: "Merge to main." },
    {
      type: "Note",
      id: "deploys/runbooks/rollback",
      title: "Rolling back",
      description: "Re-run the last good deploy.",
      tags: ["deploys"],
      body: "Re-run the last good deploy. See [release](/deploys/release.md).",
    },
    { type: "Decision", id: "decisions/pnpm", title: "We use pnpm", body: "pnpm, not bun." },
    { type: "Note", id: "welcome", title: "Welcome" },
  ]);
  await app.open("/dashboard/concepts");
  // The root lists folders only, each with how many concepts are in and under it, and last
  // Unfiled: the concepts in no folder.
  const rows = () =>
    browser.evaluate(() =>
      Array.from(document.querySelectorAll('[role="row"][data-fit-row] a')).map(
        (a) => a.getAttribute("aria-label") ?? a.textContent?.trim() ?? "",
      ),
    );
  await expect(screen.getByRole("link", "Unfiled, folder, 1 concept")).toBeVisible({
    timeout: 20_000,
  });
  expect(await rows()).toEqual([
    "decisions, folder, 1 concept",
    "deploys, folder, 2 concepts",
    "Unfiled, folder, 1 concept",
  ]);
  // A folder's row is two lines high, the same everywhere.
  const heights = await browser.evaluate(() =>
    Array.from(document.querySelectorAll("[data-fit-row]")).map(
      (r) => `${r.getAttribute("data-fit-row")}:${Math.round(r.getBoundingClientRect().height)}`,
    ),
  );
  expect(heights).toEqual(["tall:60", "tall:60", "tall:60"]);
  // Unfiled opens like any folder, at its own address; a concept in it is under it.
  await screen.getByRole("link", "Unfiled, folder, 1 concept").tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\?unfiled=1$/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "Unfiled", { level: 1 })).toBeVisible();
  await screen.getByRole("link", "Welcome").first().tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/welcome$/, { timeout: 20_000 });
  await expect(
    screen.getByRole("navigation", "Breadcrumb").getByRole("link", "Unfiled"),
  ).toBeVisible();
  await expect(browser.locator('[role="tree"] [aria-current="page"]')).toContainText("Welcome");
  await app.open("/dashboard/concepts");
  await expect(screen.getByRole("link", "Unfiled, folder, 1 concept")).toBeVisible({
    timeout: 20_000,
  });
  // The tree starts closed, its four roots alone; Concepts opens by its chevron, in place.
  await expect(browser.locator('[role="tree"] a')).toHaveCount(4);
  await openRoot(browser, "concepts");
  // The tree opens a branch without leaving the place: its folders load then.
  await expect(screen.getByRole("link", "runbooks, folder, 1 concept")).toBeHidden();
  await browser.locator('[role="tree"] a[href="/dashboard/folders/deploys"] > :first-child').tap();
  await expect(screen.getByRole("link", "runbooks, folder, 1 concept")).toBeVisible({
    timeout: 20_000,
  });
  await expect(browser).toHaveURL(/\/dashboard\/concepts$/);
  await screen.getByRole("link", "runbooks, folder, 1 concept").tap();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/deploys\/runbooks$/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "runbooks", { level: 1 })).toBeVisible();
  // A row opens the concept alone in the pane, at its own address: its text, and its facts beside it.
  await screen.getByRole("link", "Rolling back").first().tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/deploys\/runbooks\/rollback$/, {
    timeout: 20_000,
  });
  await expect(screen.getByRole("heading", "Rolling back", { level: 1 })).toBeVisible();
  await expect(
    screen.getByText("Re-run the last good deploy.", { exact: false }).first(),
  ).toBeVisible();
  await expect(screen.getByText("Related", { exact: true })).toBeVisible();
  // Its one action is on its title's line; the header row holds none (Copy link is the palette's).
  await expect(screen.getByRole("button", "Request a change")).toBeVisible();
  await expect(screen.getByRole("button", "Copy link")).toBeHidden();
  // The tree marks it, in its folder.
  await expect(browser.locator('[role="tree"] [aria-current="page"]')).toContainText(
    "Rolling back",
  );
  // Back returns to the folder's list.
  await browser.back();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/deploys\/runbooks$/, { timeout: 20_000 });
  // The address a row once had beside its list (`?open=`) goes to the concept's own.
  await app.open("/dashboard/folders/deploys/runbooks?open=deploys%2Frunbooks%2Frollback");
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/deploys\/runbooks\/rollback$/, {
    timeout: 20_000,
  });
  await expect(
    screen.getByText("Re-run the last good deploy.", { exact: false }).first(),
  ).toBeVisible();
  // A link in its text opens that concept the same way.
  await screen.getByRole("link", "release").tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/deploys\/release$/, {
    timeout: 20_000,
  });
  // A folder is its list: no List | Read, and the old Read address lands on the list.
  await app.open("/dashboard/folders/deploys?view=read");
  await expect(browser).toHaveURL(/\/dashboard\/folders\/deploys$/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "deploys", { level: 1 })).toBeVisible();
  await expect(screen.getByRole("link", "Read deploys as one page")).toBeHidden();
  // Addresses from before the explorer still land.
  await app.open("/dashboard/concepts?shelf=deploys");
  await expect(browser).toHaveURL(/\/dashboard\/folders\/deploys$/, { timeout: 20_000 });
  await app.open("/dashboard?tab=concepts");
  await expect(browser).toHaveURL(/\/dashboard\/concepts$/, { timeout: 20_000 });
});

test("the tree opens one level at a time, and a folder closed forgets what was open under it", async ({
  app,
  browser,
}) => {
  const who = await signIn(browser, "concepts-tree-levels", "individual");
  await seedConcepts(who, [
    { type: "Note", id: "deploys/release", title: "Release process", body: "Merge to main." },
    { type: "Note", id: "deploys/runbooks/rollback", title: "Rolling back", body: "Re-run." },
  ]);
  await app.open("/dashboard/concepts");
  await openRoot(browser, "concepts");
  const tree = (href: string) => browser.locator(`[role="tree"] a[href="${href}"]`);
  const deploys = tree("/dashboard/folders/deploys");
  const runbooks = tree("/dashboard/folders/deploys/runbooks");
  const rollback = tree("/dashboard/concepts/deploys/runbooks/rollback");
  // Opening a folder shows what's directly in it: its own folder is there, closed.
  await deploys.tap();
  await expect(runbooks).toHaveCount(1, { timeout: 20_000 });
  await expect(rollback).toHaveCount(0);
  // Each level opens by its own press.
  await runbooks.tap();
  await expect(rollback).toHaveCount(1, { timeout: 20_000 });
  // Closed and opened again, deploys shows one level: runbooks is closed.
  await deploys.tap();
  await expect(runbooks).toHaveCount(0);
  await deploys.tap();
  await expect(runbooks).toHaveCount(1, { timeout: 20_000 });
  await expect(rollback).toHaveCount(0);
});

test("a folder's list fits the window at two heights, pages in place, sorts from its headings, and a concept's way back keeps the page", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "concepts-pages", "individual");
  await seedConcepts(
    who,
    Array.from({ length: 25 }, (_, i) => ({
      type: "Note",
      id: `notes/n${String(i + 1).padStart(2, "0")}`,
      title: `Note ${String(i + 1).padStart(2, "0")}`,
    })),
  );
  const pad = (n: number) => `Note ${String(n).padStart(2, "0")}`;
  await app.open("/dashboard/folders/notes");
  // Newest first, as many rows as the window holds, the page numbers on its last line.
  await expect(screen.getByRole("link", pad(25))).toBeVisible({ timeout: 20_000 });
  const short = await browser.evaluate(fitted);
  expect(short.rows).toBeGreaterThanOrEqual(3);
  expect(short.off).toBeLessThanOrEqual(2);
  expect(short.rows).toBeLessThan(25);
  expect(short.over).toBe(0);
  expect(short.foot).toBeGreaterThanOrEqual(0);
  // A taller window holds more, and still doesn't scroll.
  await browser.setViewport({ width: 1280, height: 1080 });
  await expect(screen.getByRole("link", pad(25 - short.rows))).toBeVisible({ timeout: 10_000 });
  const tall = await browser.evaluate(fitted);
  expect(tall.rows).toBeGreaterThan(short.rows);
  expect(tall.over).toBe(0);
  await browser.setViewport({ width: 1280, height: 800 });
  await expect(screen.getByRole("link", pad(25 - short.rows))).toBeHidden({ timeout: 10_000 });
  const last = String(Math.ceil(25 / short.rows));
  await screen.getByRole("link", last).tap();
  await expect(browser).toHaveURL(new RegExp(`page=${last}`));
  await expect(screen.getByRole("link", pad(1))).toBeVisible();
  await expect(screen.getByRole("link", pad(25))).toBeHidden();
  // A concept opens alone; the breadcrumb's folder returns to the list on its last page.
  await screen.getByRole("link", pad(1)).tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/notes\/n01$/, { timeout: 30_000 });
  await expect(screen.getByRole("heading", pad(1), { level: 1 })).toBeVisible();
  await screen.getByRole("navigation", "Breadcrumb").getByRole("link", "notes").tap();
  await expect(browser).toHaveURL(new RegExp(`/dashboard/folders/notes\\?page=${last}$`), {
    timeout: 20_000,
  });
  await expect(screen.getByRole("link", pad(1))).toBeVisible();
  // The order is the column headings': Changed turns round, Name sorts A to Z. No Filter.
  await expect(screen.getByRole("button", "Filter")).toBeHidden();
  await screen.getByRole("link", "Changed").tap();
  await expect(browser).toHaveURL(/sort=oldest/, { timeout: 20_000 });
  await expect(screen.getByRole("link", pad(1))).toBeVisible();
  await expect(screen.getByRole("link", pad(25))).toBeHidden();
  await screen.getByRole("link", "Name").tap();
  await expect(browser).toHaveURL(/sort=name/, { timeout: 20_000 });
  await expect(screen.getByRole("columnheader", "Name")).toHaveAttribute("aria-sort", "ascending");
  // An old link's filter keys are dropped, not applied.
  await app.open("/dashboard/folders/notes?kind=decision&who=me");
  await expect(screen.getByRole("link", pad(25))).toBeVisible({ timeout: 20_000 });
});

test("Needs you, History and Settings › Team fit the pane at two heights; a date never ends a page; keys turn pages", {
  session: "library",
}, async ({ app, screen, browser }) => {
  for (const height of [1080, 600]) {
    await browser.setViewport({ width: 1280, height });
    for (const path of ["/dashboard/needs", "/dashboard/history"]) {
      await app.open(path);
      const fit = await browser.evaluate(fitted, false);
      expect(fit.over).toBe(0);
      expect(fit.rows).toBeGreaterThanOrEqual(1);
      expect(fit.off).toBeLessThanOrEqual(2);
    }
    // History's last line on a page is a change, never a date's heading.
    const lastIsHeading = await browser.evaluate(() => {
      const rows = Array.from(document.querySelectorAll<HTMLElement>("main [data-fit-row]"));
      return rows.at(-1)?.getAttribute("data-slot") === "grid-group";
    });
    expect(lastIsHeading).toBe(false);
    // Settings › Team: each table and its section's heading fit a screen of the pane.
    await app.open("/dashboard/settings/team");
    await expect(screen.getByRole("navigation", "Breadcrumb")).toBeVisible({ timeout: 20_000 });
    await browser.evaluate(fitted, false);
    const tables = await browser.evaluate(() => {
      const pane = document.querySelector("main") as HTMLElement;
      return Array.from(
        document.querySelectorAll<HTMLElement>("main [data-fit][data-measured]"),
      ).map((t) => {
        const top = (t.closest("section") ?? t).getBoundingClientRect().top;
        return Math.round(t.getBoundingClientRect().bottom - top - pane.clientHeight);
      });
    });
    for (const over of tables) expect(over).toBeLessThanOrEqual(0);
  }
  // At 600px History pages; Right with focus on a row turns to page 2, Left back.
  await app.open("/dashboard/history");
  await browser.evaluate(fitted);
  await browser.locator('main [data-slot="grid-row"] a').first().focus();
  await browser.keyboard.press("ArrowRight");
  await expect(browser).toHaveURL(/[?&]page=2/, { timeout: 10_000 });
  await browser.keyboard.press("PageUp");
  await expect(browser).not.toHaveURL(/[?&]page=2/, { timeout: 10_000 });
});

test("a row's menu, a folder's Request a change in it; the map's old address is the list", {
  session: "library",
}, async ({ app, screen, browser }) => {
  // A folder's row menu also asks for a change on the folder: the dialog, over the list.
  await app.open("/dashboard/concepts");
  await browser.locator('main [role="row"] a[href="/dashboard/folders/auth"]').secondaryTap();
  await screen.getByRole("menuitem", "Request a change").tap();
  await expect(screen.getByRole("dialog", "Request a change")).toBeVisible();
  await browser.keyboard.press("Escape");
  await expect(screen.getByRole("dialog")).toBeHidden();
  await app.open("/dashboard/folders/auth");
  // Right-click a concept's row: Open, Copy link, Copy id; nothing in it changes anything.
  await screen.getByRole("link", "Sessions").secondaryTap();
  await expect(screen.getByRole("menuitem", "Copy link")).toBeVisible();
  await expect(screen.getByRole("menuitem", "Copy id")).toBeVisible();
  await expect(screen.getByRole("menuitem", "Request a change")).toBeHidden();
  await screen.getByRole("menuitem", "Open").tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/auth\/sessions$/, { timeout: 20_000 });
  // The map of folders is gone: its old address is the list.
  await app.open("/dashboard/concepts?view=map");
  await expect(browser).toHaveURL(/\/dashboard\/concepts$/, { timeout: 20_000 });
  await expect(screen.getByRole("link", "Map")).toBeHidden();
});

test("the search is a word search; Libro answers only when asked, over the other matches", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "concepts-ask", "individual");
  // The stack's fake Jev says a concept answers when its title says "jev" (tests/fake-gateway.ts).
  await seedConcepts(who, [
    {
      type: "Note",
      id: "ops/rotate",
      title: "Rotating keys (jev)",
      description: "How to rotate the signing key.",
      body: "Create a new signing key, deploy it, then retire the old signing key.",
    },
    {
      type: "Note",
      id: "ops/key-storage",
      title: "Signing key storage",
      description: "Where the signing key is kept.",
      body: "The signing key is kept in the vault.",
    },
    { type: "Note", id: "welcome", title: "Welcome" },
  ]);
  await app.open("/dashboard/folders/ops");
  await expect(screen.getByRole("link", "Signing key storage")).toBeVisible({ timeout: 20_000 });
  // Ctrl+K focuses the header's Search field: no dialog, nothing listed while typing.
  await browser.keyboard.press("Control+k");
  const search = browser.locator('[data-slot="pane-bar"] input[aria-label="Search"]');
  await expect(search).toBeFocused();
  await expect(search).toHaveAttribute("placeholder", "Search");
  await expect(browser.locator('[role="dialog"]')).toHaveCount(0);
  await search.fill("How do we rotate the signing key?");
  await expect(browser.locator('[role="listbox"]')).toHaveCount(0);
  // Enter searches by word, whatever the words: a question stays a word search, free.
  await browser.keyboard.press("Enter");
  await expect(browser).toHaveURL(/\/dashboard\/search\?q=How[^&]*$/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "Search", { level: 1 })).toBeVisible();
  await expect(screen.getByRole("link", "Rotating keys (jev)")).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("link", "Welcome")).toBeHidden();
  await expect(screen.getByRole("region", /^“/)).toBeHidden();
  // Each result says its folder, a link to it.
  await expect(
    browser.locator('[role="row"] a[href="/dashboard/folders/ops"]').first(),
  ).toBeVisible();
  // Ask Libro, beside the field: pressed, the field asks (one credit) and offers ready questions.
  // (By its control: "Ask Libro this" on the results is another button.)
  const ask = browser.locator('[data-slot="pane-bar"] [data-control="library.mode"]');
  await ask.tap();
  await expect(ask).toHaveAttribute("aria-pressed", "true");
  await expect(search).toHaveAttribute("placeholder", "Ask Libro about this library");
  await search.fill("How do we rotate the signing key?");
  await browser.keyboard.press("Enter");
  await expect(browser).toHaveURL(/ask=1/, { timeout: 30_000 });
  await expect(screen.getByRole("heading", "Libro's answer", { level: 1 })).toBeVisible({
    timeout: 30_000,
  });
  const answer = screen.getByRole("region", "“How do we rotate the signing key?”");
  await expect(answer).toBeVisible({ timeout: 30_000 });
  await expect(answer).toContainText("Rotating keys (jev)");
  await expect(answer).toContainText("retire the old signing key");
  await expect(screen.getByText(/Libro is \d+% sure/)).toBeVisible();
  // The other word matches list under it: the concept that answers is not a row again.
  await expect(screen.getByRole("link", "Signing key storage")).toBeVisible();
  await expect(
    browser.locator('[role="row"] a[href="/dashboard/concepts/ops/rotate"]'),
  ).toHaveCount(0);
  // Asked, the mode is Search again: no second credit by accident.
  await expect(ask).toHaveAttribute("aria-pressed", "false");
  // A ready question, from the empty field in Libro's mode.
  await app.open("/dashboard/concepts");
  await ask.tap();
  await search.fill("");
  await search.focus();
  await expect(screen.getByRole("option", "What changed this week?")).toBeVisible();
  await screen.getByRole("option", "What changed this week?").tap();
  await expect(browser).toHaveURL(/ask=1/, { timeout: 30_000 });
  await expect(screen.getByRole("heading", "Libro's answer", { level: 1 })).toBeVisible({
    timeout: 30_000,
  });
  // A search that finds nothing says so, and offers Libro.
  await app.open("/dashboard/search?q=zzzunknownword");
  await expect(screen.getByText(/^No concept has these words\./)).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("button", "Ask Libro this")).toBeVisible();
  // An old search address lands on the search.
  await app.open("/dashboard/concepts?q=signing");
  await expect(browser).toHaveURL(/\/dashboard\/search\?q=signing$/, { timeout: 20_000 });
});
