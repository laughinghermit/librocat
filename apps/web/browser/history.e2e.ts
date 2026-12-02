/**
 * The audit trail: a concept's versions (who changed what, a version read
 * in full over what it changed) and the explorer's History (years,
 * months, weeks and days as folders, a span's changes newest first).
 */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { seedConcepts, signIn } from "./support.ts";

const rollback = (body: string, tags: string[]) => ({
  type: "Note",
  id: "ops/rollback",
  title: "Rolling back a bad release",
  description: "Re-run the last good deploy.",
  tags,
  body,
});

test("a concept's versions: who changed what, and an old version read in full over its diff", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "history", "individual");
  // Three versions, each written the way an agent writes: the second and third rewrite the body.
  await seedConcepts(who, [rollback("Open the last good deploy.\nClick Redeploy.", ["ops"])]);
  await seedConcepts(who, [
    rollback("Open the last good deploy.\nClick Re-run all jobs.", ["ops"]),
  ]);
  await seedConcepts(who, [
    rollback("Open the last good deploy.\nClick Re-run all jobs.\nPost in the incident channel.", [
      "ops",
      "deploys",
    ]),
  ]);
  await app.open("/dashboard/concepts/ops/rollback");
  await expect(screen.getByText("Post in the incident channel.", { exact: false })).toBeVisible({
    timeout: 20_000,
  });
  // Its versions are a list in the facts side bar, newest first: when and who on each row,
  // the whole sentence of who did what as the row's tooltip.
  const version = (said: string) =>
    browser.locator(`[data-slot="facts-side"] li[title*="${said}"] a`);
  await expect(version(", with librocat, updated the body and tags.")).toBeVisible();
  await expect(version(", with librocat, created this concept.")).toBeVisible();
  // The middle version, read in full: what it changed, over the text as it was.
  await version(", with librocat, updated the body.").tap();
  await expect(browser).toHaveURL(/\/dashboard\/history\/\d{4}-\d{2}-\d{2}\/\d+\/ops\/rollback/, {
    timeout: 20_000,
  });
  await expect(screen.getByText(/^Version \d+, from/)).toBeVisible({ timeout: 20_000 });
  await expect(browser.locator('[data-op="remove"]').first()).toContainText("Click Redeploy.");
  await expect(browser.locator('[data-op="add"]').first()).toContainText("Click Re-run all jobs.");
  await expect(screen.getByText("Post in the incident channel.", { exact: false })).toBeHidden();
  // The notice over the text and the facts beside it both lead back.
  await screen.getByRole("main").getByRole("link", "Current version").first().tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/ops\/rollback$/, {
    timeout: 20_000,
  });
  await expect(screen.getByText(/^Version \d+, from/)).toBeHidden();
});

test("History is one timeline: changes under their dates, newest first, and one opens that version", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "history-days", "individual");
  await seedConcepts(
    who,
    Array.from({ length: 22 }, (_, i) => ({
      type: "Note",
      id: `notes/n${String(i + 1).padStart(2, "0")}`,
      title: `Note ${String(i + 1).padStart(2, "0")}`,
      body: `Note ${i + 1} says one thing.`,
    })),
  );
  await app.open("/dashboard/concepts");
  await screen.getByRole("link", "History").tap();
  await expect(browser).toHaveURL(/\/dashboard\/history/, { timeout: 20_000 });
  // One day so far: one heading, a date with its year and never "Today". Chosen in the tree,
  // History opened like any root: the four roots and its one year, a folder.
  const heads = browser.locator('[data-slot="grid-group"]');
  await expect(heads).toHaveCount(1, { timeout: 20_000 });
  await expect(heads.first()).toHaveText(/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/);
  await expect(browser.locator('[role="tree"] a')).toHaveCount(5);
  // Its chevron closes it and opens it again, as the other roots': one level, its years.
  const chevron = browser.locator('[role="tree"] a[aria-label="History"] > :first-child');
  await chevron.tap();
  await expect(browser.locator('[role="tree"] a')).toHaveCount(4);
  await chevron.tap();
  const tree = browser.locator('[role="tree"]');
  // Year, month, week, day: each a level down, and each narrows the pane to itself.
  const year = tree.getByRole("link", /^\d{4}$/);
  await expect(year).toBeVisible({ timeout: 20_000 });
  await year.tap();
  await expect(browser).toHaveURL(/\/dashboard\/history\?from=\d{4}-01-01&to=\d{4}-12-31/, {
    timeout: 20_000,
  });
  const month = tree.getByRole("link", /^[A-Z][a-z]+ \d{4}$/);
  await expect(month).toBeVisible({ timeout: 20_000 });
  await month.tap();
  await expect(browser).toHaveURL(/\?from=\d{4}-\d{2}-01&to=\d{4}-\d{2}-\d{2}/, {
    timeout: 20_000,
  });
  const week = tree.getByRole("link", /^Week of /);
  await expect(week).toBeVisible({ timeout: 20_000 });
  await week.tap();
  const day = tree.getByRole("link", /^[A-Z][a-z]{2} \d{1,2}, \d{4}$/);
  await expect(day).toBeVisible({ timeout: 20_000 });
  await day.tap();
  await expect(browser).toHaveURL(/\?from=(\d{4}-\d{2}-\d{2})&to=\1/, { timeout: 20_000 });
  // The breadcrumb is the way down, each step but the last a link.
  const crumbs = screen.getByRole("navigation", "Breadcrumb");
  await expect(crumbs.getByRole("link", "History")).toBeVisible();
  await expect(crumbs.getByRole("link", /^\d{4}$/)).toBeVisible();
  await expect(crumbs.getByRole("link", /^[A-Z][a-z]+$/)).toBeVisible();
  await expect(crumbs.getByRole("link", /^[A-Z][a-z]{2} \d{1,2}( – \d{1,2})?$/)).toBeVisible();
  await expect(crumbs).toContainText(/[A-Z][a-z]{2} \d{1,2}, \d{4}$/);
  // Newest first, each row the concept, the kind of change, when and who.
  await expect(screen.getByRole("link", "Note 22").first()).toBeVisible();
  await expect(screen.getByText("Created").first()).toBeVisible();
  // A day's old addresses are that day's span.
  const today = new Date().toISOString().slice(0, 10);
  await app.open(`/dashboard/history/${today}`);
  await expect(browser).toHaveURL(new RegExp(`/dashboard/history\\?from=${today}&to=${today}`), {
    timeout: 20_000,
  });
  await app.open(`/dashboard/history?day=${today}`);
  await expect(browser).toHaveURL(new RegExp(`/dashboard/history\\?from=${today}&to=${today}`), {
    timeout: 20_000,
  });
  await expect(screen.getByRole("link", "Note 22").first()).toBeVisible({ timeout: 20_000 });
  // A change opens the concept at that version.
  await screen.getByRole("link", "Note 22").first().tap();
  // A change's address names its day and its version; the tree marks its day.
  await expect(browser).toHaveURL(/\/dashboard\/history\/\d{4}-\d{2}-\d{2}\/\d+\/notes\/n22/, {
    timeout: 20_000,
  });
  await expect(screen.getByText("The first version: it created this concept.")).toBeVisible({
    timeout: 20_000,
  });
  await expect(browser.locator('[role="tree"] [data-current]')).toHaveText(
    /[A-Z][a-z]{2} \d{1,2}, \d{4}/,
    {
      timeout: 20_000,
    },
  );
  // The old tab's address lands on History.
  await app.open("/dashboard?tab=history");
  await expect(browser).toHaveURL(/\/dashboard\/history/, { timeout: 20_000 });
});
