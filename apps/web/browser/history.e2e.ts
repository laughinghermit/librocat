/**
 * The audit trail: a concept's History (who changed what, each version
 * opening in place to its diff, and a past version read in full) and the
 * Library's History tab (every change, newest first, a row opening in
 * place, pages).
 */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { fitted, seedConcepts, signIn } from "./support.ts";

const rollback = (body: string, tags: string[]) => ({
  type: "Note",
  id: "ops/rollback",
  title: "Rolling back a bad release",
  description: "Re-run the last good deploy.",
  tags,
  body,
});

test("a concept's History: who changed what, a version's diff in place, and an old version read in full", async ({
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
  // History is one quiet line until it's opened.
  const trail = screen.getByRole("button", "3 versions");
  await expect(trail).toBeVisible();
  await expect(screen.getByText(/created this concept\./)).toBeHidden();
  await trail.tap();
  // Newest first, each a sentence of who did what, and when.
  await expect(screen.getByText(/, with librocat, updated the body and tags\./)).toBeVisible();
  await expect(screen.getByText(/, with librocat, updated the body\.$/)).toBeVisible();
  await expect(screen.getByText(/, with librocat, created this concept\./)).toBeVisible();
  // The middle version opens in place: a removed line and an added one.
  await screen.getByRole("button", /updated the body\.\s/).tap();
  await expect(screen.getByText("− Click Redeploy.")).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByText("+ Click Re-run all jobs.")).toBeVisible();
  // The tags' change, from and to, on the newest.
  await screen.getByRole("button", /updated the body and tags\./).tap();
  await expect(screen.getByText("ops, deploys")).toBeVisible({ timeout: 20_000 });

  // That version, read in full, and back.
  await screen.getByRole("link", "Read this version in full").first().tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/ops\/rollback\?rev=/, {
    timeout: 20_000,
  });
  await expect(screen.getByText(/^You're reading revision \d/)).toBeVisible();
  await screen.getByRole("link", "Back to the current version").tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/ops\/rollback$/, { timeout: 20_000 });
  await expect(screen.getByText(/^You're reading revision/)).toBeHidden();
});

test("the Library's History tab: every change, newest first, a row's diff in place, and pages", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "history-tab", "individual");
  await seedConcepts(
    who,
    Array.from({ length: 22 }, (_, i) => ({
      type: "Note",
      id: `notes/n${String(i + 1).padStart(2, "0")}`,
      title: `Note ${i + 1}`,
      description: `The note numbered ${i + 1}.`,
      tags: ["notes"],
      body: `Note ${i + 1} says one thing.`,
    })),
  );
  await app.open("/dashboard/concepts");
  await expect(screen.getByRole("heading", "Library", { level: 1 })).toBeVisible();
  // History is the fourth tab, with no count; it reads its rows when it opens.
  await screen.getByRole("link", /^History$/).tap();
  await expect(browser).toHaveURL(/\/dashboard\?tab=history/, { timeout: 20_000 });
  await expect(screen.getByLabel("Search history")).toBeVisible();
  // Newest first, as every tab's rows: the concept, the kind of change, who and when.
  const newest = screen.getByRole("button", /^Note 22\s*Created/);
  await expect(newest).toBeVisible();
  await expect(newest).toContainText("librocat");
  await expect(screen.getByRole("button", /^Note 2\s*Created/)).toBeHidden();
  // A row opens in place to what it changed.
  await newest.tap();
  await expect(screen.getByText("The first version: it created this concept.")).toBeVisible({
    timeout: 20_000,
  });
  // As many a page as the window holds, each row saying its own time (a
  // list that pages has no day headings): the earliest are on the last page.
  await expect(screen.getByRole("heading", "Today")).toBeHidden();
  const { rows } = await browser.evaluate(fitted);
  await screen.getByRole("link", String(Math.ceil(22 / rows))).tap();
  await expect(screen.getByRole("button", /^Note 2\s*Created/)).toBeVisible();
  await expect(screen.getByRole("button", /^Note 22\s*Created/)).toBeHidden();
  // Typing narrows the changes on the page.
  await screen.getByLabel("Search history").fill("n01");
  await expect(screen.getByRole("button", /^Note 1\s*Created/)).toBeVisible();
  // A version read in full from History has its way back to History.
  await screen.getByRole("button", /^Note 1\s*Created/).tap();
  await screen.getByRole("link", "Read this version in full").tap();
  await expect(browser).toHaveURL(/back=history/, { timeout: 20_000 });
  await screen.getByRole("link", "History").tap();
  await expect(screen.getByLabel("Search history")).toHaveValue("n01", { timeout: 20_000 });
});
