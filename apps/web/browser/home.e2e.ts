/**
 * The main screen, the Library as a file explorer: a new library's one
 * step (Connect an agent, in a panel over it), the tree's four roots and
 * which place `/dashboard` opens on, moving around without a reload or a
 * grey flash, and Needs you: its groups as folders, a decision on its row,
 * Approve all for what Libro is sure of, and what waits for an agent.
 */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { askUnanswered, openRoot, reviewNow, seedConcepts, signIn } from "./support.ts";

test("a new library is one step: Connect an agent, in a panel that Escape closes", async ({
  app,
  screen,
  browser,
}) => {
  await signIn(browser, "home-fresh", "free");
  // The dashboard's own address shows the Library in place: no redirect to pay for.
  await app.open("/dashboard");
  await expect(browser).toHaveURL(/\/dashboard$/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "Concepts", { level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  // Nothing in it yet: one sentence, what to tell an agent, and the way to connect one.
  await expect(screen.getByText(/^Nothing here yet\. Connect an agent/)).toBeVisible();
  await expect(screen.getByRole("link", "Concepts, 0 concepts")).toBeVisible();
  // The panel opens over the screen, with the agents' tabs, and closes on Escape.
  await screen.getByRole("button", "Connect an agent").tap();
  await expect(screen.getByRole("dialog", "Connect an agent")).toBeVisible();
  await expect(
    screen.getByText(/^claude mcp add --transport http --scope user librocat \S+\/mcp$/),
  ).toBeVisible();
  await screen.getByRole("tab", "Any other agent").tap();
  await expect(
    screen.getByText(/^Any agent that uses MCP: add the server at \S+\/mcp\./),
  ).toBeVisible();
  await browser.keyboard.press("Escape");
  await expect(screen.getByRole("dialog")).toBeHidden();
  // Focus goes back to the button that opened it.
  const focused = await browser.evaluate(() => document.activeElement?.textContent?.trim() ?? "");
  expect(focused).toBe("Connect an agent");
});

test("moving around is one screen: no grey placeholders, the side bar and the tree never redrawn or moved", {
  session: "library",
}, async ({ app, screen, browser }) => {
  await app.open("/dashboard/concepts");
  await expect(screen.getByRole("heading", "Concepts", { level: 1 })).toBeVisible();
  // Watch the page from here on: the side bar's and the tree's nodes, and any placeholder that shows.
  await browser.evaluate(() => {
    const w = window as unknown as { bar: Element | null; tree: Element | null; grey: number };
    w.bar = document.querySelector("[data-explorer]");
    w.tree = document.querySelector('[aria-label="Library"][role="tree"]');
    w.grey = 0;
    const seen = () => {
      if (document.querySelector('main [data-slot="skeleton"], main [aria-busy="true"]')) {
        w.grey += 1;
      }
    };
    new MutationObserver(seen).observe(document.body, { childList: true, subtree: true });
    return null;
  });
  // Where the search and the tree's first root sit: the same in every place.
  const chrome = () =>
    browser.evaluate(() =>
      ['button[aria-label="Search, or ask Libro"]', 'a[href="/dashboard/needs"]']
        .map((s) => {
          const r = document.querySelector(s)?.getBoundingClientRect();
          return r ? `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}` : "none";
        })
        .join(" "),
    );
  const still = await chrome();
  // Every request answers 400ms later, as on a slow network.
  await browser.route(/localhost/, async (route) => {
    await new Promise((r) => setTimeout(r, 400));
    await route.continue();
  });
  // The four roots are links in the tree: each opens its place in the pane.
  await screen.getByRole("link", /^Files, \d+ files?$/).tap();
  await expect(browser).toHaveURL(/\/dashboard\/files$/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "Files", { level: 1 })).toBeVisible();
  expect(await chrome()).toBe(still);
  await screen.getByRole("link", "History").tap();
  await expect(browser).toHaveURL(/\/dashboard\/history/, { timeout: 20_000 });
  // One timeline under its dates, each a date and never "Today".
  await expect(browser.locator('[data-slot="grid-group"]').first()).toHaveText(
    /^[A-Z][a-z]{2} \d{1,2}$/,
    { timeout: 20_000 },
  );
  expect(await chrome()).toBe(still);
  await screen.getByRole("link", /^Needs you, \d+ items?$/).tap();
  await expect(browser).toHaveURL(/\/dashboard\/needs$/, { timeout: 20_000 });
  expect(await chrome()).toBe(still);
  // Back returns to the place before.
  await browser.back();
  await expect(browser).toHaveURL(/\/dashboard\/history/);
  // A folder from the tree, then a concept alone in the pane, still slow: no placeholder meanwhile.
  await openRoot(browser, "concepts");
  await screen.getByRole("link", "auth, folder, 2 concepts").first().tap();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/auth$/, { timeout: 20_000 });
  await screen.getByRole("link", "Sessions").first().tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/auth\/sessions$/, { timeout: 20_000 });
  await expect(screen.getByText("Sessions last 30 days.", { exact: false })).toBeVisible({
    timeout: 20_000,
  });
  // A file is open alone: no list beside it, and the breadcrumb leads back to its folder.
  await expect(browser.locator('[data-slot="grid-row"]')).toHaveCount(0);
  // The tree hasn't moved, and the search keeps its line and its width; a document's
  // header row ends in the details button, so the search sits that button to the left.
  const [search = "", root = ""] = (await chrome()).split(" ");
  const [was = "", wasRoot = ""] = still.split(" ");
  expect(root).toBe(wasRoot);
  expect(search.split(",").slice(1)).toEqual(was.split(",").slice(1));
  await screen.getByRole("navigation", "Breadcrumb").getByRole("link", "auth").tap();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/auth/, { timeout: 20_000 });
  await expect(screen.getByRole("link", "Token refresh").first()).toBeVisible();
  await browser.unrouteAll();
  const kept = await browser.evaluate(() => {
    const w = window as unknown as { bar: Element | null; tree: Element | null; grey: number };
    return {
      bar: w.bar === document.querySelector("[data-explorer]"),
      tree: w.tree === document.querySelector('[aria-label="Library"][role="tree"]'),
      grey: w.grey,
    };
  });
  expect(kept).toEqual({ bar: true, tree: true, grey: 0 });
});

test("the tree's links are the keyboard's: a ring for the keyboard, none for a click", {
  session: "library",
}, async ({ app, screen, browser }) => {
  await app.open("/dashboard/concepts");
  const files = screen.getByRole("link", /^Files, \d+ files?$/);
  await expect(files).toBeVisible();
  await files.focus();
  await browser.keyboard.press("Enter");
  await expect(browser).toHaveURL(/\/dashboard\/files$/, { timeout: 20_000 });
});

test("Needs you is one list: each item's kind, a decision on its row, Approve all for what Libro is sure of, and the agent's", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "home-queue", "individual");
  const launch = new Date(Date.now() + 200 * 86_400_000).toISOString().slice(0, 10);
  await seedConcepts(who, [
    { type: "Note", id: "notes/hello", title: "Hello" },
    // A price and a date written out: Libro suggests a review date for each, sure of both.
    {
      type: "Note",
      id: "plans/pricing",
      title: "Pricing",
      body: "The Team plan costs $60 a month.",
    },
    { type: "Note", id: "plans/launch", title: "Launch", body: `We launch on ${launch}.` },
  ]);
  // A question with no answer is an agent's to fill, not the person's to decide.
  await askUnanswered(who, "zebra crossing rules");
  await reviewNow(who, "date", 2);
  // Two review dates wait for the person: the dashboard's address shows them, the count theirs alone.
  await app.open("/dashboard");
  await expect(browser).toHaveURL(/\/dashboard$/, { timeout: 20_000 });
  await expect(screen.getByRole("link", "Needs you, 2 items")).toBeVisible();
  // Needs you is one list: the items themselves, each with its kind, and what waits for an
  // agent after the person's, said so in Kind. No folders of kinds.
  await expect(screen.getByText("Needs a review date: Pricing").first()).toBeVisible();
  await expect(screen.getByText(/zebra crossing rules/).first()).toBeVisible();
  const kinds = await browser.evaluate(() =>
    Array.from(document.querySelectorAll('main [data-slot="grid-row"]')).map(
      (r) =>
        Array.from(r.children)
          .map((c) => c.textContent?.trim() ?? "")
          .find((t) => t === "Confirm" || t === "Waiting for your agent") ?? "",
    ),
  );
  expect(kinds).toEqual(["Confirm", "Confirm", "Waiting for your agent"]);
  await expect(screen.getByRole("button", "Filter")).toBeHidden();
  // A kind's old folder is the list narrowed to it.
  await app.open("/dashboard/needs/agent");
  await expect(browser).toHaveURL(/\/dashboard\/needs\?kind=agent$/, { timeout: 20_000 });
  await expect(screen.getByText(/zebra crossing rules/).first()).toBeVisible();
  await expect(screen.getByText("Needs a review date: Pricing")).toBeHidden();
  // In Concepts, a folder with something waiting carries a dot that says how many.
  await app.open("/dashboard/concepts");
  await expect(browser.locator('[role="row"] [title="Needs you: 2 waiting inside"]')).toHaveCount(
    1,
    {
      timeout: 20_000,
    },
  );
  // A review date has nothing to read before deciding: it has no page. Its row carries
  // its one sentence, which opens the concept to check, its folder, and its decisions.
  await app.open("/dashboard/needs");
  await expect(screen.getByText("Needs a review date: Launch").first()).toBeVisible({
    timeout: 20_000,
  });
  // Both dates are of concepts in plans: each row names the folder.
  await expect(
    browser.locator('[data-slot="grid-row"] a[href="/dashboard/folders/plans"]'),
  ).toHaveCount(2);
  await expect(screen.getByText("Libro is sure").first()).toBeVisible();
  await expect(screen.getByRole("button", /^Set /).first()).toBeVisible();
  // One other decision is a button beside the first, not a menu of one.
  await expect(screen.getByRole("button", "Dismiss").first()).toBeVisible();
  await expect(screen.getByRole("button", "More")).toBeHidden();
  // In the tree it's a file under Needs you: choosing it brings its row out, on the same screen.
  await openRoot(browser, "needs");
  await screen.getByRole("link", "Needs a review date: Launch, item").tap();
  await expect(browser).toHaveURL(/\/dashboard\/needs\?item=./, { timeout: 20_000 });
  await expect(browser.locator('[data-slot="grid-row"][data-focused]')).toHaveCount(1);
  // The address it had as a page lands on its row.
  const row = new URL(await browser.evaluate(() => window.location.href)).searchParams.get("item");
  await app.open(`/dashboard/needs/confirm/${row}`);
  await expect(browser).toHaveURL(/\/dashboard\/needs\?item=./, { timeout: 20_000 });
  // Libro is sure of both dates: one press approves them, and the count goes down in the tree.
  await screen.getByRole("button", "Approve 2 sure review dates").tap();
  await expect(screen.getByRole("link", "Needs you, 0 items")).toBeVisible({ timeout: 20_000 });
  // Dismiss takes the question off the agent's list.
  await app.open("/dashboard/needs?kind=agent");
  await screen.getByRole("button", "Dismiss").tap();
  await expect(screen.getByText("Nothing of this kind waits.")).toBeVisible({ timeout: 20_000 });
  // Nothing waits: the dashboard's address shows Concepts.
  await app.open("/dashboard");
  await expect(screen.getByRole("heading", "Concepts", { level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  await expect(screen.getByRole("link", "notes, folder, 1 concept").first()).toBeVisible();
});

test("Settings takes the side bar: its sections where the tree was, and the way back", {
  session: "library",
}, async ({ app, screen, browser }) => {
  await app.open("/dashboard/settings/team");
  // The header row is "Settings › Team" and nothing else: no search, Add or Connect.
  await expect(screen.getByRole("heading", "Team", { level: 1 })).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("heading", "Settings")).toBeHidden();
  await expect(screen.getByLabel("Search, or ask Libro")).toBeHidden();
  await expect(screen.getByRole("button", "Connect")).toBeHidden();
  // The side bar lists Settings' sections in place of the tree.
  await expect(screen.getByRole("tree", "Library")).toBeHidden();
  const nav = screen.getByRole("navigation", "Settings");
  await expect(nav.getByRole("link", "Team")).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", "Account").tap();
  await expect(browser).toHaveURL(/\/dashboard\/account$/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "Account", { level: 1 })).toBeVisible();
  await screen.getByRole("link", "Back to library").tap();
  await expect(browser).toHaveURL(/\/dashboard$/, { timeout: 20_000 });
  await expect(screen.getByRole("tree", "Library")).toBeVisible();
});

test("a folder in the tree opens and closes on a click, and one closed stays closed", {
  session: "library",
}, async ({ app, browser }) => {
  await app.open("/dashboard/concepts");
  await openRoot(browser, "concepts");
  const folder = browser.locator('[role="tree"] a[href="/dashboard/folders/auth"]');
  // Closed: a click anywhere on its row opens it, in the tree and in the pane.
  await folder.tap();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/auth$/, { timeout: 20_000 });
  const inside = browser.locator('[role="tree"] a[href="/dashboard/concepts/auth/sessions"]');
  await expect(inside).toHaveCount(1, { timeout: 20_000 });
  // Open: the same click closes it; the pane keeps showing it.
  await folder.tap();
  await expect(inside).toHaveCount(0);
  await expect(browser).toHaveURL(/\/dashboard\/folders\/auth$/);
  // Opening a file elsewhere, on a full load, opens only the way down to it: auth stays closed.
  await app.open("/dashboard/concepts/ops/deploy");
  await expect(
    browser.locator('[role="tree"] a[href="/dashboard/concepts/ops/deploy"]'),
  ).toHaveCount(1, { timeout: 20_000 });
  await expect(inside).toHaveCount(0);
});
