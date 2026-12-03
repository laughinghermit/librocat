/**
 * Concepts in the explorer: folders at any depth, a folder's list and its
 * columns' order, a concept opened alone and the way back to its page, a
 * row's menu, the search in the top bar, and Ask Libro.
 */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { crumb, fitted, seedConcepts, signIn } from "./support.ts";

test("folders at any depth: a folder lists folders then files, Unfiled is a folder, and a concept opens alone", async ({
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
  // The pane's list (the tree, open along the way here, names the same folders).
  const pane = screen.getByRole("main");
  await expect(pane.getByRole("link", "Unfiled, folder, 1 concept")).toBeVisible({
    timeout: 20_000,
  });
  expect(await rows()).toEqual([
    "decisions, folder, 1 concept",
    "deploys, folder, 2 concepts",
    "Unfiled, folder, 1 concept",
  ]);
  // Unfiled opens like any folder, at its own address; a concept in it is under it.
  await pane.getByRole("link", "Unfiled, folder, 1 concept").tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\?unfiled=1$/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "Unfiled", { level: 1 })).toBeVisible();
  await screen.getByRole("link", "Welcome").first().tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/welcome$/, { timeout: 20_000 });
  await expect(screen.getByRole("navigation", "Breadcrumb")).toContainText("Unfiled");
  await expect(browser.locator('[role="tree"] [aria-current="page"]').first()).toContainText(
    "Welcome",
  );
  // Folders at any depth, from the pane: deploys holds runbooks, which holds the concept.
  await app.open("/dashboard/concepts");
  await pane.getByRole("link", "deploys, folder, 2 concepts").tap();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/deploys$/, { timeout: 20_000 });
  await pane.getByRole("link", "runbooks, folder, 1 concept").tap();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/deploys\/runbooks$/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "runbooks", { level: 1 })).toBeVisible();
  // A row opens the concept alone in the pane, at its own address: its text, and its facts beside it.
  await pane.getByRole("link", "Rolling back").tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/deploys\/runbooks\/rollback$/, {
    timeout: 20_000,
  });
  await expect(screen.getByRole("heading", "Rolling back", { level: 1 })).toBeVisible();
  await expect(
    screen.getByText("Re-run the last good deploy.", { exact: false }).first(),
  ).toBeVisible();
  await expect(screen.getByText("Related", { exact: true })).toBeVisible();
  // The tree marks it, in its folder.
  await expect(browser.locator('[role="tree"] [aria-current="page"]').first()).toContainText(
    "Rolling back",
  );
  // Back returns to the folder's list.
  await browser.back();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/deploys\/runbooks$/, { timeout: 20_000 });
  // A link in its text opens that concept the same way.
  await pane.getByRole("link", "Rolling back").tap();
  await pane.getByRole("link", "release").tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/deploys\/release$/, {
    timeout: 20_000,
  });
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
  // A to Z, as the tree lists them, as many rows as the window holds, the page numbers on its
  // last line.
  await expect(screen.getByRole("link", pad(1))).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("columnheader", "Name")).toHaveAttribute("aria-sort", "ascending");
  const short = await browser.evaluate(fitted);
  expect(short.rows).toBeGreaterThanOrEqual(3);
  expect(short.off).toBeLessThanOrEqual(2);
  expect(short.rows).toBeLessThan(25);
  expect(short.over).toBe(0);
  expect(short.foot).toBeGreaterThanOrEqual(0);
  // A taller window holds more, and still doesn't scroll.
  await browser.setViewport({ width: 1280, height: 1080 });
  await expect(screen.getByRole("link", pad(short.rows + 1))).toBeVisible({ timeout: 10_000 });
  const tall = await browser.evaluate(fitted);
  expect(tall.rows).toBeGreaterThan(short.rows);
  expect(tall.over).toBe(0);
  await browser.setViewport({ width: 1280, height: 800 });
  await expect(screen.getByRole("link", pad(short.rows + 1))).toBeHidden({ timeout: 10_000 });
  const last = String(Math.ceil(25 / short.rows));
  await screen.getByRole("link", last).tap();
  await expect(browser).toHaveURL(new RegExp(`page=${last}`));
  await expect(screen.getByRole("link", pad(25))).toBeVisible();
  await expect(screen.getByRole("link", pad(1))).toBeHidden();
  // A concept opens alone; the breadcrumb's folder returns to the list on its last page.
  await screen.getByRole("link", pad(25)).tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/notes\/n25$/, { timeout: 30_000 });
  await expect(screen.getByRole("heading", pad(25), { level: 1 })).toBeVisible();
  await crumb(screen, "notes");
  await expect(browser).toHaveURL(new RegExp(`/dashboard/folders/notes\\?page=${last}$`), {
    timeout: 20_000,
  });
  await expect(screen.getByRole("link", pad(25))).toBeVisible();
  // The order is the column headings': Changed sorts newest first, Name back to A to Z. No Filter.
  await expect(screen.getByRole("button", "Filter")).toBeHidden();
  await screen.getByRole("link", "Changed").tap();
  await expect(browser).toHaveURL(/sort=newest/, { timeout: 20_000 });
  await expect(screen.getByRole("link", pad(25))).toBeVisible();
  await expect(screen.getByRole("link", pad(1))).toBeHidden();
  await screen.getByRole("link", "Name").tap();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/notes$/, { timeout: 20_000 });
  await expect(screen.getByRole("columnheader", "Name")).toHaveAttribute("aria-sort", "ascending");
});

test("a row's menu: a folder's asks for a change, a concept's opens and copies", {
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
  // (By its control: "Get Libro's answer" on the results is another button.)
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
  // Pressed with the field empty, Ask Libro offers them at once (docs/design.md, the header's search).
  await app.open("/dashboard/concepts");
  await ask.tap();
  // An option's name carries its "1 credit" hint.
  const ready = screen.getByRole("option", /^What changed this week\?/);
  await expect(ready).toBeVisible();
  await ready.tap();
  await expect(browser).toHaveURL(/ask=1/, { timeout: 30_000 });
  await expect(screen.getByRole("heading", "Libro's answer", { level: 1 })).toBeVisible({
    timeout: 30_000,
  });
  // A search that finds nothing says so, and offers Libro.
  await app.open("/dashboard/search?q=zzzunknownword");
  await expect(screen.getByText(/^No concept has these words\./)).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("button", "Get Libro's answer")).toBeVisible();
});
