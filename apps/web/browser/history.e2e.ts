/**
 * The audit trail: a concept's versions (who changed what, a version read
 * in full over what it changed) and the explorer's History (days as
 * folders, a day's changes newest first, pages).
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
  await screen.getByRole("main").getByRole("link", "Current version").tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/ops\/rollback$/, {
    timeout: 20_000,
  });
  await expect(screen.getByText(/^Version \d+, from/)).toBeHidden();
});

test("History is a folder of days: a day lists its changes, newest first, and one opens that version", async ({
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
  // One day so far: a folder that says how many changes, and by whom.
  // A day is named by its date, never "Today".
  const today = screen.getByRole("link", /^[A-Z][a-z]{2} \d{1,2}, folder, 22 changes$/).first();
  await expect(today).toBeVisible({ timeout: 20_000 });
  await today.tap();
  await expect(browser).toHaveURL(/\/dashboard\/history\/\d{4}-\d{2}-\d{2}/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", /^[A-Z][a-z]{2} \d{1,2}$/, { level: 1 })).toBeVisible();
  // Newest first, each row the concept, the kind of change, when and who.
  await expect(screen.getByRole("link", "Note 22").first()).toBeVisible();
  await expect(screen.getByText("Created").first()).toBeVisible();
  await expect(screen.getByRole("link", "Note 01")).toBeHidden();
  // A change opens the concept at that version.
  await screen.getByRole("link", "Note 22").first().tap();
  // A change has an address under its day, so the tree keeps it selected under History.
  await expect(browser).toHaveURL(/\/dashboard\/history\/\d{4}-\d{2}-\d{2}\/\d+\/notes\/n22/, {
    timeout: 20_000,
  });
  await expect(screen.getByText("The first version: it created this concept.")).toBeVisible({
    timeout: 20_000,
  });
  // The old tab's address lands on History.
  await app.open("/dashboard?tab=history");
  await expect(browser).toHaveURL(/\/dashboard\/history/, { timeout: 20_000 });
});
