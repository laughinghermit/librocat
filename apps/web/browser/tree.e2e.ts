/**
 * The tree and the pane never disagree, a file explorer's contract
 * (src/lib/tree-press.ts): a row's name shows it in the pane, its chevron
 * opens it in the tree alone, an open folder's name still goes there, a
 * folder opens one level at a time, and the pane drives the tree back: the
 * row it shows is the one marked. The rules themselves are unit tests
 * (tests/explorer-tree.test.ts); this is the screen keeping them.
 */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { askUnanswered, seedConcepts, signIn } from "./support.ts";

const tree = '[role="tree"]';
// The marked treeitem's own row: its first link (an open one holds its children's too).
const marked = `${tree} [aria-current="page"] a`;
const history = `${tree} a[aria-label="History"]`;
const rowOf = (label: string) => `${tree} a[aria-label^="${label},"]`;
const chevronOf = (label: string) => `${rowOf(label)} [data-slot="tree-indicator"]`;

test("a row's name goes, its chevron only opens, one level at a time, and the pane marks its row", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "tree", "individual");
  await seedConcepts(who, [
    { type: "Note", id: "api/auth", title: "API auth", body: "Tokens." },
    { type: "Note", id: "api/webhooks/retries", title: "Webhook retries", body: "Three times." },
  ]);
  await app.open("/dashboard/folders/api");
  await expect(browser.locator(marked).first()).toContainText("api", { timeout: 20_000 });
  // The chevron: History opens in the tree, the pane and the address stay.
  await browser.locator(`${history} [data-slot="tree-indicator"]`).tap();
  await expect(browser.locator(tree).getByRole("link", /^\d{4}$/)).toBeVisible({ timeout: 20_000 });
  await expect(browser).toHaveURL(/\/dashboard\/folders\/api$/);
  await expect(browser.locator(marked).first()).toContainText("api");
  // History's name goes to History, though it is open.
  await browser.locator(history).tap();
  await expect(browser).toHaveURL(/\/dashboard\/history/, { timeout: 20_000 });
  await expect(browser.locator(marked).first()).toContainText("History");
  // api's name goes back to api; it opens one level: webhooks is there, closed.
  await browser.locator(rowOf("api")).tap();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/api$/, { timeout: 20_000 });
  await expect(browser.locator(rowOf("webhooks"))).toBeVisible();
  await expect(browser.locator(`${tree} a[href$="/api/webhooks/retries"]`)).toHaveCount(0);
  // The name of the row the pane shows folds it; the pane stays.
  await browser.locator(rowOf("api")).tap();
  await expect(browser.locator(rowOf("webhooks"))).toHaveCount(0);
  await expect(browser).toHaveURL(/\/dashboard\/folders\/api$/);
  await browser.locator(rowOf("api")).tap();
  await expect(browser.locator(rowOf("webhooks"))).toBeVisible();
  // From the pane: a child folder opens; the tree reveals and marks it, once.
  await browser.locator('main [role="row"] a[href="/dashboard/folders/api/webhooks"]').tap();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/api\/webhooks$/, { timeout: 20_000 });
  await expect(browser.locator(marked).first()).toContainText("webhooks");
  await expect(browser.locator(`${tree} [role="treeitem"][aria-current="page"]`)).toHaveCount(1);
  // The breadcrumb up moves the mark; Back and Forward keep both in step.
  await screen.getByRole("navigation", "Breadcrumb").getByRole("link", "api").tap();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/api$/, { timeout: 20_000 });
  await expect(browser.locator(marked).first()).toContainText("api");
  await browser.back();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/api\/webhooks$/, { timeout: 20_000 });
  await expect(browser.locator(marked).first()).toContainText("webhooks");
  await browser.forward();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/api$/, { timeout: 20_000 });
  // Folding the marked row's folder keeps the pane, and the folder wears the mark.
  await app.open("/dashboard/folders/api/webhooks");
  await expect(browser.locator(marked).first()).toContainText("webhooks", { timeout: 20_000 });
  await browser.locator(chevronOf("api")).tap();
  await expect(browser.locator(`${tree} [data-folded]`)).toContainText("api");
  await expect(browser).toHaveURL(/\/dashboard\/folders\/api\/webhooks$/);
  // The tree's links are the keyboard's too.
  await browser.locator(rowOf("Files")).focus();
  await browser.keyboard.press("Enter");
  await expect(browser).toHaveURL(/\/dashboard\/files$/, { timeout: 20_000 });
});

test("a kind of Needs you and History's periods each mark their own row", async ({
  app,
  browser,
}) => {
  const who = await signIn(browser, "tree-kinds", "individual");
  await seedConcepts(who, [{ type: "Note", id: "notes/hello", title: "Hello", body: "Hi." }]);
  await askUnanswered(who, "zebra crossing rules");
  await app.open("/dashboard/needs");
  await browser.locator(chevronOf("Needs you")).tap();
  const kind = browser.locator(`${tree} a[href^="/dashboard/needs?kind="]`).first();
  await expect(kind).toBeVisible({ timeout: 20_000 });
  await kind.tap();
  await expect(browser).toHaveURL(/\/dashboard\/needs\?kind=/, { timeout: 20_000 });
  await expect(browser.locator(marked).first()).toHaveAttribute(
    "href",
    /^\/dashboard\/needs\?kind=agent$/,
  );

  await app.open("/dashboard/history");
  await browser.locator(`${tree} a[aria-label="History"] [data-slot="tree-indicator"]`).tap();
  const steps = [/^\d{4}$/, /^[A-Z][a-z]+ \d{4}$/, /^Week of /, /^[A-Z][a-z]{2} \d{1,2}, \d{4}$/];
  for (const name of steps) {
    const row = browser.locator(tree).getByRole("link", name).first();
    await expect(row).toBeVisible({ timeout: 20_000 });
    await row.tap();
    await expect(browser).toHaveURL(/\/dashboard\/history\?from=/, { timeout: 20_000 });
    await expect(
      browser.locator(`${tree} [aria-current="page"]`).getByRole("link", name).first(),
    ).toBeVisible();
    // The pane lists what the tree lists under it: the next step's row is there too.
    const next = steps[steps.indexOf(name) + 1];
    if (next) await expect(browser.locator("main").getByRole("link", next).first()).toBeVisible();
  }

  // From the pane: a period's row opens it, and the tree reveals and marks it.
  await app.open("/dashboard/history");
  for (const name of steps) {
    await browser.locator("main").getByRole("link", name).first().tap();
    await expect(browser).toHaveURL(/\/dashboard\/history\?from=/, { timeout: 20_000 });
    await expect(
      browser.locator(`${tree} [aria-current="page"]`).getByRole("link", name).first(),
    ).toBeVisible({ timeout: 20_000 });
  }
});
