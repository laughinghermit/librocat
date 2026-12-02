/**
 * The tree and the pane never disagree, a file explorer's contract
 * (src/lib/tree-press.ts): a row's name shows it in the pane, its chevron
 * opens it in the tree alone, an open folder's name still goes there, and
 * the pane drives the tree back: the row it shows is the one marked.
 */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";

const tree = '[role="tree"]';
const marked = `${tree} [aria-current="page"]`;
const rowOf = (label: string) => `${tree} a[aria-label^="${label},"]`;
const chevronOf = (label: string) => `${rowOf(label)} [data-slot="tree-indicator"]`;

test("a row's name goes, its chevron only opens, and an open folder's name still goes", {
  session: "library",
}, async ({ app, screen, browser }) => {
  await app.open("/dashboard/folders/api");
  await expect(browser.locator(marked)).toContainText("api", { timeout: 20_000 });
  // The chevron: Files opens in the tree, the pane and the address stay.
  await browser.locator(chevronOf("Files")).tap();
  await expect(browser.locator(`${tree} a[href^="/dashboard/files/"]`).first()).toBeVisible({
    timeout: 20_000,
  });
  await expect(browser).toHaveURL(/\/dashboard\/folders\/api$/);
  await expect(browser.locator(marked)).toContainText("api");
  // The regression: Files is open, the pane is on api; Files' name goes to Files.
  await browser.locator(rowOf("Files")).tap();
  await expect(browser).toHaveURL(/\/dashboard\/files$/, { timeout: 20_000 });
  await expect(browser.locator(marked)).toContainText("Files");
  await expect(browser.locator(`${tree} a[href^="/dashboard/files/"]`).first()).toBeVisible();
  // And back: api is open in the tree, the pane on Files; api's name goes to api.
  await browser.locator(rowOf("api")).tap();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/api$/, { timeout: 20_000 });
  await expect(browser.locator(marked)).toContainText("api");
  // The name of the row the pane shows folds it; the pane stays.
  await expect(browser.locator(rowOf("webhooks"))).toBeVisible();
  await browser.locator(rowOf("api")).tap();
  await expect(browser.locator(rowOf("webhooks"))).toHaveCount(0);
  await expect(browser).toHaveURL(/\/dashboard\/folders\/api$/);
  await browser.locator(rowOf("api")).tap();
  await expect(browser.locator(rowOf("webhooks"))).toBeVisible();
  // From the pane: a child folder opens; the tree reveals and marks it.
  await browser.locator('main [role="row"] a[href="/dashboard/folders/api/webhooks"]').tap();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/api\/webhooks$/, { timeout: 20_000 });
  await expect(browser.locator(marked)).toContainText("webhooks");
  await expect(browser.locator(`${tree} [data-current]`)).toHaveCount(1);
  // The breadcrumb up: the mark moves, and the row we came from is brought out in the list.
  await screen.getByRole("navigation", "Breadcrumb").getByRole("link", "api").tap();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/api$/, { timeout: 20_000 });
  await expect(browser.locator(marked)).toContainText("api");
  await expect(
    browser.locator('main [data-focused] a[href="/dashboard/folders/api/webhooks"]'),
  ).toHaveCount(1);
  // Back and forward keep both in step.
  await browser.back();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/api\/webhooks$/, { timeout: 20_000 });
  await expect(browser.locator(marked)).toContainText("webhooks");
  await browser.forward();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/api$/, { timeout: 20_000 });
  await expect(browser.locator(marked)).toContainText("api");
  // Folding the marked row's folder keeps the pane, and the folder wears the mark.
  await app.open("/dashboard/folders/api/webhooks");
  await expect(browser.locator(marked)).toContainText("webhooks", { timeout: 20_000 });
  await browser.locator(chevronOf("api")).tap();
  await expect(browser.locator(`${tree} [data-folded]`)).toContainText("api");
  await expect(browser).toHaveURL(/\/dashboard\/folders\/api\/webhooks$/);
});

test("a kind of Needs you, a kind of Files, and History's periods each mark their own row", {
  session: "library",
}, async ({ app, browser }) => {
  await app.open("/dashboard/needs");
  await browser.locator(chevronOf("Needs you")).tap();
  const kind = browser.locator(`${tree} a[href^="/dashboard/needs?kind="]`).first();
  await expect(kind).toBeVisible({ timeout: 20_000 });
  await kind.tap();
  await expect(browser).toHaveURL(/\/dashboard\/needs\?kind=/, { timeout: 20_000 });
  await expect(browser.locator(`${marked}[href^="/dashboard/needs?kind="]`)).toHaveCount(1);

  await app.open("/dashboard/files");
  await browser.locator(chevronOf("Files")).tap();
  const files = browser.locator(`${tree} a[href^="/dashboard/files/"]`).first();
  await expect(files).toBeVisible({ timeout: 20_000 });
  await files.tap();
  await expect(browser).toHaveURL(/\/dashboard\/files\/[a-z]+$/, { timeout: 20_000 });
  await expect(browser.locator(`${marked}[href^="/dashboard/files/"]`)).toHaveCount(1);

  await app.open("/dashboard/history");
  await browser.locator(`${tree} a[aria-label="History"] [data-slot="tree-indicator"]`).tap();
  const steps = [/^\d{4}$/, /^[A-Z][a-z]+ \d{4}$/, /^Week of /, /^[A-Z][a-z]{2} \d{1,2}, \d{4}$/];
  for (const name of steps) {
    const row = browser.locator(tree).getByRole("link", name).first();
    await expect(row).toBeVisible({ timeout: 20_000 });
    await row.tap();
    await expect(browser).toHaveURL(/\/dashboard\/history\?from=/, { timeout: 20_000 });
    await expect(browser.locator(marked)).toHaveText(name);
  }
});
