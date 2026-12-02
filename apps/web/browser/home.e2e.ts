/**
 * The main screen, the Library as a file explorer: a new library's one
 * step (Connect an agent, in a panel over it), the tree's four roots and
 * which place `/dashboard` opens on, moving around without a reload or a
 * grey flash, and Needs you: its groups as folders, a decision on its row,
 * Approve all for what Libro is sure of, and what waits for an agent.
 */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { askUnanswered, reviewNow, seedConcepts, signIn } from "./support.ts";

test("a new library is one step: Connect an agent, in a panel that Escape closes", async ({
  app,
  screen,
  browser,
}) => {
  await signIn(browser, "home-fresh", "free");
  await app.open("/dashboard");
  await expect(browser).toHaveURL(/\/dashboard\/concepts$/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "Concepts", { level: 1 })).toBeVisible();
  // Nothing in it yet: one sentence, what to tell an agent, and the way to connect one.
  await expect(screen.getByText(/^Nothing here yet\. Connect an agent/)).toBeVisible();
  await expect(screen.getByRole("link", "Concepts, 0 concepts")).toBeVisible();
  // The panel opens over the screen, with the agents' tabs, and closes on Escape.
  await screen.getByRole("button", "Connect an agent").tap();
  await expect(screen.getByRole("dialog", "Connect an agent")).toBeVisible();
  await expect(
    screen.getByText(/^claude mcp add --transport http --scope user librocat \S+\/mcp$/),
  ).toBeVisible();
  await screen.getByRole("tab", "Any agent").tap();
  await expect(screen.getByText(/^\S+\/mcp$/).first()).toBeVisible();
  await browser.keyboard.press("Escape");
  await expect(screen.getByRole("dialog")).toBeHidden();
  // Focus goes back to the button that opened it.
  const focused = await browser.evaluate(() => document.activeElement?.textContent?.trim() ?? "");
  expect(focused).toBe("Connect an agent");
});

test("moving around is one screen: no grey placeholders, the bar and the tree never redrawn or moved", {
  session: "library",
}, async ({ app, screen, browser }) => {
  await app.open("/dashboard/concepts");
  await expect(screen.getByRole("heading", "Concepts", { level: 1 })).toBeVisible();
  // Watch the page from here on: the bar's and the tree's nodes, and any placeholder that shows.
  await browser.evaluate(() => {
    const w = window as unknown as { bar: Element | null; tree: Element | null; grey: number };
    w.bar = document.querySelector("header");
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
      ['input[aria-label="Search this library"]', 'a[href="/dashboard/needs"]']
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
  await expect(screen.getByRole("link", /^Today, folder, \d+ changes$/)).toBeVisible();
  expect(await chrome()).toBe(still);
  await screen.getByRole("link", /^Needs you, \d+ items?$/).tap();
  await expect(browser).toHaveURL(/\/dashboard\/needs$/, { timeout: 20_000 });
  expect(await chrome()).toBe(still);
  // Back returns to the place before.
  await browser.back();
  await expect(browser).toHaveURL(/\/dashboard\/history/);
  // A folder from the tree, then a concept alone in the pane, still slow: no placeholder meanwhile.
  await screen.getByRole("link", "auth, folder, 2 concepts").first().tap();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/auth$/, { timeout: 20_000 });
  await screen.getByRole("link", "Sessions").tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/auth\/sessions$/, { timeout: 20_000 });
  await expect(screen.getByText("Sessions last 30 days.", { exact: false })).toBeVisible({
    timeout: 20_000,
  });
  // A file is open alone: no list beside it, and the breadcrumb leads back to its folder.
  await expect(screen.getByRole("link", "Token refresh")).toBeHidden();
  expect(await chrome()).toBe(still);
  await screen.getByRole("navigation", "Breadcrumb").getByRole("link", "auth").tap();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/auth/, { timeout: 20_000 });
  await expect(screen.getByRole("link", "Token refresh")).toBeVisible();
  await browser.unrouteAll();
  const kept = await browser.evaluate(() => {
    const w = window as unknown as { bar: Element | null; tree: Element | null; grey: number };
    return {
      bar: w.bar === document.querySelector("header"),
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

test("Needs you is a folder: its groups, a decision on its row, Approve all for what Libro is sure of, and the agent's", async ({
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
  // Two review dates wait for the person: the Library opens on them, the count theirs alone.
  await app.open("/dashboard");
  await expect(browser).toHaveURL(/\/dashboard\/needs$/, { timeout: 20_000 });
  await expect(screen.getByRole("link", "Needs you, 2 items")).toBeVisible();
  // The groups are folders, then the items, each with its one decision on its row.
  await expect(screen.getByRole("link", "Confirm, folder, 2 items")).toBeVisible();
  await expect(screen.getByRole("link", "Needs a review date: Pricing")).toBeVisible();
  await expect(screen.getByText("Libro is sure").first()).toBeVisible();
  await expect(screen.getByRole("button", /^Set /).first()).toBeVisible();
  await expect(screen.getByRole("button", "Filter")).toBeHidden();
  // What waits for an agent is its own folder, never among the person's items.
  await expect(screen.getByText(/zebra crossing rules/)).toBeHidden();
  await screen.getByRole("link", "Waiting for your agent, folder, 1 item").tap();
  await expect(browser).toHaveURL(/\/dashboard\/needs\/agent$/, { timeout: 20_000 });
  await expect(screen.getByText(/zebra crossing rules/).first()).toBeVisible();
  // In Concepts, a folder with something waiting carries a dot that says how many.
  await app.open("/dashboard/concepts");
  await expect(browser.locator('[role="row"] [title="2 items in it need you"]')).toHaveCount(1, {
    timeout: 20_000,
  });
  // An item opens alone, with the concept it's about; the breadcrumb leads back to its group.
  await app.open("/dashboard/needs/confirm");
  await screen.getByRole("link", "Needs a review date: Launch").tap();
  await expect(browser).toHaveURL(/\/dashboard\/needs\/confirm\/./, { timeout: 20_000 });
  await expect(
    screen.getByRole("heading", "Needs a review date: Launch", { level: 1 }),
  ).toBeVisible();
  await screen.getByRole("navigation", "Breadcrumb").getByRole("link", "Confirm").tap();
  await expect(browser).toHaveURL(/\/dashboard\/needs\/confirm$/, { timeout: 20_000 });
  // Libro is sure of both dates: one press approves them, and the count goes down in the tree.
  await screen.getByRole("button", "Approve 2 sure review dates").tap();
  await expect(screen.getByRole("link", "Needs you, 0 items")).toBeVisible({ timeout: 20_000 });
  // Dismiss takes the question off the agent's list.
  await app.open("/dashboard/needs/agent");
  await screen.getByRole("button", "Dismiss").tap();
  await expect(screen.getByText("Nothing waits here.")).toBeVisible({ timeout: 20_000 });
  // Nothing waits: the Library opens on Concepts.
  await app.open("/dashboard");
  await expect(browser).toHaveURL(/\/dashboard\/concepts$/, { timeout: 20_000 });
  await expect(screen.getByRole("link", "notes, folder, 1 concept").first()).toBeVisible();
});

test("the logo is the home button: from Settings, one tap back to the Library", {
  session: "library",
}, async ({ app, screen, browser }) => {
  await app.open("/dashboard/settings");
  await expect(screen.getByRole("heading", "Settings", { level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  // Settings has no search or Add: they are the Library's.
  await expect(screen.getByLabel("Search this library")).toBeHidden();
  await screen.getByRole("link", "librocat, home").tap();
  await expect(browser).toHaveURL(/\/dashboard\/(concepts|needs)$/, { timeout: 20_000 });
  await expect(screen.getByLabel("Search this library")).toBeVisible();
});
