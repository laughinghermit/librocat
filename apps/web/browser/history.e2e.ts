/**
 * The audit trail: a concept's versions (who changed what, a version read
 * in full over what it changed) and History's one timeline. Its periods in
 * the tree are tree.e2e.ts's; what a revision records is
 * tests/history.e2e.test.ts's.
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
  // Folded under how many there are; a press opens them.
  await screen.getByRole("button", /^3 versions/).tap();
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

test("History is one timeline: changes under their date, newest first, and one opens that version", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "history-days", "individual");
  await seedConcepts(who, [
    { type: "Note", id: "notes/n01", title: "Note 01", body: "One." },
    { type: "Note", id: "notes/n02", title: "Note 02", body: "Two." },
  ]);
  await app.open("/dashboard/history");
  // One day so far: one heading, a date with its year (never "Today").
  const heads = browser.locator('[data-slot="grid-group"]');
  await expect(heads).toHaveCount(1, { timeout: 20_000 });
  await expect(heads.first()).toHaveText(/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/);
  // Newest first; each row the concept and the kind of change.
  const rows = browser.locator('main [data-slot="grid-row"]');
  await expect(rows.first()).toContainText("Note 02");
  await expect(rows.first()).toContainText("Created");
  // A change opens the concept at that version; its address names its day and version.
  await screen.getByRole("link", "Note 02").first().tap();
  await expect(browser).toHaveURL(/\/dashboard\/history\/\d{4}-\d{2}-\d{2}\/\d+\/notes\/n02/, {
    timeout: 20_000,
  });
  await expect(screen.getByText("The first version: it created this concept.")).toBeVisible({
    timeout: 20_000,
  });
});
